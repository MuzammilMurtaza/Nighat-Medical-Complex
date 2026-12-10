const express = require('express');
const router = express.Router();
const { makeKey, hashKey, scope, grants } = require('../middleware/patientAccess');
const Appointment = require('../models/Appointment');
const {
    getAvailableSlots,
    createAppointment,
    getAppointments,
    confirmAppointment,
    cancelAppointment,
    updateAppointmentStatus,
    rescheduleAppointment
} = require('../controllers/appointmentController');
const { validateBookingInput } = require('../middleware/validationMiddleware');
const { protectAdmin, requireAdministrator } = require('../middleware/authMiddleware');

router.get('/slots', getAvailableSlots);
router.post('/', protectAdmin, validateBookingInput, createAppointment);
router.get('/', protectAdmin, getAppointments);
router.get('/search', async (req, res, next) => {
    try {
        const data = await Appointment.find(scope(grants(req)));
        const query = String(req.query.query || req.query.appointmentId || req.query.phone || req.query.tokenNumber || '').trim().replace(/^#/, '').toLowerCase();
        const matches = query ? data.filter(item => [item.appointmentId, item.phone, item.tokenNumber].some(value => value?.toLowerCase() === query)) : [];
        res.set('Cache-Control', 'no-store').json({ success: true, data: matches });
    } catch (error) { next(error); }
});
router.post('/:id/recovery', protectAdmin, requireAdministrator, async (req, res, next) => {
    try {
        const accessKey = makeKey();
        const record = await Appointment.findOneAndUpdate({ appointmentId: req.params.id }, { accessHash: hashKey(accessKey) });
        if (!record) return res.status(404).json({ success: false, message: 'Appointment record not found.' });
        res.set('Cache-Control', 'no-store').json({ success: true, data: { accessKey } });
    } catch (error) { next(error); }
});
router.patch('/:id/confirm', protectAdmin, confirmAppointment);
router.patch('/:id/cancel', protectAdmin, cancelAppointment);
router.patch('/:id/status', protectAdmin, updateAppointmentStatus);
router.patch('/:id/reschedule', protectAdmin, rescheduleAppointment);

module.exports = router;
