const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const OffDay = require('../models/OffDay');
const BlockedSlot = require('../models/BlockedSlot');
const SpecialSchedule = require('../models/SpecialSchedule');
const Clinic = require('../models/Clinic');
const { generateTokenNumber } = require('../utils/tokenGenerator');
const { generateAppointmentId } = require('../utils/appointmentIdGenerator');
const { generateSlotsForDate } = require('../utils/slotGenerator');
const { successResponse, errorResponse } = require('../utils/response');

// In-memory cache fallback for development without active MongoDB
let memoryAppointments = [];

// GET /api/appointments/slots?date=YYYY-MM-DD
const getAvailableSlots = async (req, res, next) => {
    try {
        if (mongoose.connection.readyState !== 1) return errorResponse(res, 503, 'Live appointment availability is temporarily unavailable. Please retry.');
        const { date } = req.query;
        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return errorResponse(res, 400, 'Valid date parameter (YYYY-MM-DD) is required.');
        }

        const slotResult = await generateSlotsForDate({
            dateStr: date,
            doctorId: req.query.doctorId,
            AppointmentModel: Appointment,
            OffDayModel: OffDay,
            BlockedSlotModel: BlockedSlot,
            SpecialScheduleModel: SpecialSchedule,
            ClinicModel: Clinic
        });

        // Filter out memory appointments if running in dev fallback
        if (memoryAppointments.length > 0) {
            const bookedTimesInMemory = memoryAppointments
                .filter(a => a.date === date && a.status !== 'cancelled')
                .map(a => a.time);
            slotResult.slots = slotResult.slots.filter(s => !bookedTimesInMemory.includes(s));
        }

        return successResponse(res, 200, 'Available slots fetched successfully', slotResult);
    } catch (error) {
        next(error);
    }
};

// POST /api/appointments
const createAppointment = async (req, res, next) => {
    try {
        const savedAppointment = await require('../services/bookingService').bookAppointment({ ...req.body, accessHash: undefined });
        return successResponse(res, 201, 'Appointment booked successfully', savedAppointment.toObject({ transform: (doc, record) => { delete record.accessHash; return record; } }));
    } catch (error) {
        if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
        next(error);
    }
};

// GET /api/appointments
const getAppointments = async (req, res, next) => {
    try {
        const { status, date, search } = req.query;
        if ([status,date,search].some(value => value !== undefined && (typeof value !== 'string' || value.length > 160))) {
            return errorResponse(res,400,'Appointment filters must be text.');
        }
        const filter = {};
        if (status) filter.status = status;
        if (date) filter.date = date;
        if (search) {
            const literal = search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
            filter.$or = ['patientName','phone','appointmentId','tokenNumber']
                .map(field => ({ [field]: { $regex:literal, $options:'i' } }));
        }

        let appointments = [];
        try {
            appointments = await Appointment.find(filter).sort({ createdAt: -1 });
        } catch (e) {
            if (process.env.VERCEL === '1') throw e;
            appointments = memoryAppointments;
        }

        return successResponse(res, 200, 'Appointments retrieved successfully', appointments);
    } catch (error) {
        next(error);
    }
};

const { mutableStatuses } = require('../services/bookingService');

function changeStatus(forcedStatus) {
    return async (req,res,next) => {
        try {
            const {id} = req.params;
            const status = forcedStatus || req.body.status;
            if (!['pending','confirmed','completed','cancelled','no-show'].includes(status)) {
                return errorResponse(res,400,'Invalid appointment status.');
            }
            const key = mongoose.Types.ObjectId.isValid(id) ? {$or:[{_id:id},{appointmentId:id}]} : {appointmentId:id};
            const current = await Appointment.findOne(key);
            if (!current) return errorResponse(res,404,'Appointment record not found.');
            if (current.status.toLowerCase() === status) return successResponse(res,200,'Appointment status unchanged',current);
            if (!mutableStatuses.includes(current.status)) return errorResponse(res,409,'This appointment can no longer be changed.');
            const changes = {status};
            if (status === 'confirmed') changes.confirmedAt = new Date();
            if (status === 'cancelled') {
                changes.cancelledAt = new Date();
                changes.cancellationReason = typeof req.body.reason === 'string' ? req.body.reason.slice(0,500) : 'Staff request';
            }
            const updated = await Appointment.findOneAndUpdate(
                {_id:current._id,status:current.status,date:current.date,time:current.time},
                {$set:changes},{returnDocument:'after',runValidators:true}
            );
            if (!updated) return errorResponse(res,409,'This appointment changed. Refresh and try again.');
            return successResponse(res,200,'Appointment status updated',updated);
        } catch (error) { next(error); }
    };
}
const confirmAppointment = changeStatus('confirmed');
const cancelAppointment = changeStatus('cancelled');
const updateAppointmentStatus = changeStatus();

// PATCH /api/appointments/:id/reschedule
const rescheduleAppointment = async (req,res,next) => {
 try { const saved=await require('../services/bookingService').rescheduleBooking(req.params.id,req.body);return successResponse(res,200,'Appointment rescheduled successfully',saved); }
 catch(error){if(error.statusCode)return errorResponse(res,error.statusCode,error.message);next(error);}
};

module.exports = {
    getAvailableSlots,
    createAppointment,
    getAppointments,
    confirmAppointment,
    cancelAppointment,
    updateAppointmentStatus,
    rescheduleAppointment,
    memoryAppointments
};
