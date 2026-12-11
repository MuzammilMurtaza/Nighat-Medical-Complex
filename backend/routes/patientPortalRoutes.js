const express = require('express');
const rateLimit = require('../middleware/clinicRateLimit');
const Appointment = require('../models/Appointment');
const Report = require('../models/Report');
const OffDay = require('../models/OffDay');
const SpecialSchedule = require('../models/SpecialSchedule');
const { getKnowledge } = require('../services/knowledgeService');
const { clinicNow, minutes } = require('../utils/slotGenerator');
const { bookAppointment, rescheduleBooking } = require('../services/bookingService');
const access = require('../middleware/patientAccess');
const { uploadReport } = require('../middleware/uploadMiddleware');
const reports = require('../controllers/reportController');
const { successResponse: ok, errorResponse: fail } = require('../utils/response');

const router = express.Router();
const limited = (namespace,limit) => rateLimit(namespace,{
    windowMs: 60000, limit, standardHeaders: 'draft-7', legacyHeaders: false,
    handler: (req,res) => fail(res,429,'Too many requests. Please try again in a minute.')
});
const run = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(error => {
    if (error.statusCode) return fail(res, error.statusCode, error.message);
    next(error);
});
const fields = 'appointmentId tokenNumber patientName doctorId doctorName appointmentType clinic city date time status createdAt';
const active = ['pending', 'Pending', 'confirmed', 'Confirmed', 'rescheduled', 'Rescheduled'];
router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
router.get('/clinic-status', run(async (req, res) => {
    const now = clinicNow();
    const { schedule } = await getKnowledge();
    const day = new Date(now.date + 'T00:00:00Z').toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' }).toLowerCase();
    const weekly = schedule.weekly[day];
    const [off, special] = await Promise.all([OffDay.exists({ date: now.date }), SpecialSchedule.findOne({ date: now.date })]);
    const start = Math.max(minutes(weekly?.open), minutes(special?.openingTime || weekly?.open));
    const end = Math.min(minutes(weekly?.close), minutes(special?.closingTime || weekly?.close));
    const open = !!(schedule.verified && weekly?.active && !off && now.minute >= start && now.minute < end &&
        !(weekly.breaks || []).some(item => now.minute >= minutes(item.start) && now.minute < minutes(item.end)));
    return ok(res, 200, 'Clinic status', { open, verified: !!schedule.verified });
}));
router.get('/records', run(async (req, res) => {
    const granted = access.grants(req);
    if (!granted.length) return ok(res, 200, 'Verification required', { verified: false, appointments: [], reports: [] });
    const appointments = await Appointment.find(access.scope(granted)).select(fields).sort({ date: 1 }).lean();
    const reports = await Report.find({ ownerAppointment: { $in: appointments.map(item => item._id) } })
        .select('reportId appointmentId originalFileName status createdAt fileSize').sort({ createdAt: -1 }).lean();
    return ok(res, 200, 'Patient records', { verified: !!appointments.length, appointments, reports });
}));
router.post('/bookings', limited('booking',15), access.protectWrite, run(async (req, res) => {
    const { accessKey, patientName, phone, date, time, doctorId, notes } = req.body;
    if (!access.validKey(accessKey)) return fail(res, 400, 'Invalid booking credential.');
    const appointment = await bookAppointment({
        patientName, phone, date, time, doctorId, source: 'website_form',
        notes: typeof notes === 'string' ? notes.slice(0, 500) : '', accessHash: access.hashKey(accessKey)
    });
    if (!access.matches(appointment.accessHash, accessKey)) return fail(res, 409, 'This appointment already exists. Use your access key or contact clinic staff.');
    access.grant(req, res, appointment.appointmentId, accessKey);
    return ok(res, 201, 'Appointment booked', { appointmentId: appointment.appointmentId, tokenNumber: appointment.tokenNumber });
}));
router.post('/verify', limited('verify',8), access.protectWrite, run(async (req, res) => {
    const { appointmentId, accessKey } = req.body;
    if (typeof appointmentId !== 'string' || appointmentId.length > 100 || !access.validKey(accessKey)) {
        return fail(res, 400, 'Enter a valid reference and access key.');
    }
    const appointment = await Appointment.findOne({ appointmentId: appointmentId.trim().toUpperCase() }).select('+accessHash');
    if (!access.matches(appointment?.accessHash, accessKey)) return fail(res, 401, 'Appointment access could not be verified.');
    access.grant(req, res, appointment.appointmentId, accessKey);
    return ok(res, 200, 'Appointment verified');
}));
router.post('/sign-out', access.protectWrite, (req, res) => {
    access.signOut(res);
    return ok(res, 200, 'Patient access locked');
});
router.patch('/bookings/:id', limited('modify',20), access.protectWrite, access.owned, run(async (req, res) => {
    const { action, date, time, reason } = req.body;
    const appointment = req.appointment;
    const now = clinicNow();
    if (!active.includes(appointment.status) || appointment.date < now.date ||
        (appointment.date === now.date && minutes(appointment.time) <= now.minute)) {
        return fail(res, 409, 'This appointment can no longer be changed.');
    }
    let updated;
    if (action === 'reschedule') {
        updated = await rescheduleBooking(String(appointment._id), { date, time, doctorId: appointment.doctorId }, { status: appointment.status, accessHash: appointment.accessHash });
    } else {
        const update = action === 'cancel' ? {
            status: 'cancelled', cancelledAt: new Date(),
            cancellationReason: typeof reason === 'string' ? reason.slice(0, 500) : 'Patient request'
        } : action === 'confirm' && ['pending', 'Pending'].includes(appointment.status) ? {
            status: 'confirmed', confirmedAt: new Date()
        } : null;
        if (!update) return fail(res, 409, 'This action is unavailable.');
        updated = await Appointment.findOneAndUpdate({
            _id: appointment._id, status: appointment.status, date: appointment.date, time: appointment.time,
            accessHash: appointment.accessHash
        }, { $set: update }, { returnDocument:'after', runValidators:true });
        if (!updated) return fail(res, 409, 'This appointment changed. Please retry.');
    }
    const record = Object.fromEntries(fields.split(' ').map(field=>[field,updated[field]]));
    return ok(res, 200, 'Appointment updated',record);
}));
router.post('/reports', limited('report',8), access.protectWrite, access.owned, uploadReport.single('reportFile'), reports.uploadMedicalReport);
const {receiveChunk,receiveReportPart} = require('../middleware/reportParts');
router.post('/reports/parts', limited('report-parts',40), access.protectWrite, access.owned, receiveChunk, receiveReportPart);
router.get('/reports/:reportId', run(async (req, res, next) => {
    const appointments = await Appointment.find(access.scope(access.grants(req))).distinct('_id');
    const report = await Report.findOne({ reportId: req.params.reportId, ownerAppointment: { $in: appointments } });
    if (!report) return fail(res, 404, 'Report unavailable.');
    await require('../services/reportStorage').downloadReport(req,res,next,report);
}));
module.exports = router;
