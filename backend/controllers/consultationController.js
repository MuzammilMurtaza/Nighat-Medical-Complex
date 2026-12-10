const { randomUUID } = require('node:crypto');
const Consultation = require('../models/Consultation');
const { clinicNow, minutes } = require('../utils/slotGenerator');
const { normalizePhone } = require('../services/bookingService');
const { getDBStatus } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/response');

async function createConsultationRequest(req, res, next) {
    const { patientName, phone, preferredDate, preferredTime, reason = '' } = req.body || {};
    const now = clinicNow();
    const minute = typeof preferredTime === 'string' ? minutes(preferredTime) : NaN;
    const parsed = typeof preferredDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(preferredDate)
        ? new Date(preferredDate + 'T00:00:00Z') : null;
    if (typeof patientName !== 'string' || patientName.trim().length < 2 || patientName.trim().length > 160 ||
        typeof phone !== 'string' || typeof reason !== 'string' || reason.length > 1000 ||
        !parsed || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== preferredDate ||
        !Number.isFinite(minute) || preferredDate < now.date || (preferredDate === now.date && minute <= now.minute)) {
        return errorResponse(res,400,'Enter a valid consultation date, time and patient details.');
    }
    try {
        const normalizedPhone = normalizePhone(phone);
        if (!getDBStatus()) return errorResponse(res,503,'Consultation requests are temporarily unavailable.');
        const item = await Consultation.create({
            requestId:'VRT-'+randomUUID(),patientName:patientName.trim(),phone:normalizedPhone,
            preferredDate,preferredTime,reason:reason.trim()
        });
        return successResponse(res,201,'Virtual consultation request submitted successfully',{requestId:item.requestId,status:item.status});
    } catch (error) {
        if (error.statusCode===400) return errorResponse(res,400,error.message);
        next(error);
    }
}
async function getConsultations(req,res,next) {
    try {
        if (!getDBStatus()) return errorResponse(res,503,'Consultations are temporarily unavailable.');
        const records = await Consultation.find().sort({createdAt:-1});
        return successResponse(res,200,'Virtual consultations fetched',records);
    } catch (error) { next(error); }
}
async function updateConsultationStatus(req,res,next) {
    try {
        const status = req.body?.status;
        if (!['pending','approved','completed','cancelled'].includes(status)) return errorResponse(res,400,'Invalid consultation status.');
        if (!getDBStatus()) return errorResponse(res,503,'Consultations are temporarily unavailable.');
        const updated = await Consultation.findByIdAndUpdate(req.params.id,{$set:{status}},{returnDocument:'after',runValidators:true});
        if (!updated) return errorResponse(res,404,'Consultation request not found.');
        return successResponse(res,200,'Appointment request updated',updated);
    } catch (error) { next(error); }
}
module.exports = { createConsultationRequest, getConsultations, updateConsultationStatus };
