const mongoose = require('mongoose');
const Report = require('../models/Report');
const { storeReport, unlinkReport, downloadReport } = require('../services/reportStorage');
const fs = require('fs');
const { randomUUID } = require('node:crypto');
const { successResponse, errorResponse } = require('../utils/response');

let memoryReports = [];

// Ownership is resolved before multipart parsing.
const uploadMedicalReport = async (req, res, next) => {
    if (!req.file) return errorResponse(res, 400, 'A PDF, JPEG or PNG file is required.');
    let gridFsId;
    try {
        let signature = req.file.buffer?.subarray(0,8);
        if (!signature) {
            const handle = await fs.promises.open(req.file.path, 'r');
            try {
                signature = Buffer.alloc(8);
                await handle.read(signature, 0, signature.length, 0);
            } finally { await handle.close(); }
        }
        const valid = signature.subarray(0, 5).toString() === '%PDF-' && req.file.mimetype === 'application/pdf'
            || signature.subarray(0, 3).toString('hex') === 'ffd8ff' && /^image\/(p)?jpeg$/.test(req.file.mimetype)
            || signature.toString('hex') === '89504e470d0a1a0a' && req.file.mimetype === 'image/png';
        const extension = require('node:path').extname(req.file.originalname).toLowerCase();
        const expected = {'.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
        if (!valid || expected[extension] !== req.file.mimetype.replace('image/pjpeg','image/jpeg')) {
            if (req.file.path) await fs.promises.unlink(req.file.path);
            return errorResponse(res, 400, 'The file contents do not match a supported report format.');
        }
        const appointment = req.appointment;
        const reportId = req.reportId || 'REP-' + randomUUID();
        if (req.file.buffer) gridFsId = await storeReport(req.file.buffer,reportId);
        const report = await Report.create({
            reportId,
            patientName: appointment.patientName, phone: appointment.phone,
            ownerAppointment: appointment._id, appointmentId: appointment.appointmentId, token: appointment.tokenNumber,
            originalFileName: req.file.originalname, storedFileName: req.file.filename || reportId,
            mimeType: req.file.mimetype, fileSize: req.file.size, storagePath: req.file.path, gridFsId
        });
        const metadata = { reportId: report.reportId, fileName: report.originalFileName, status: report.status, uploadDate: report.createdAt };
        return res.status(201).json({ success: true, data: metadata, report: metadata });
    } catch (error) {
        if (req.file.path) await fs.promises.unlink(req.file.path).catch(() => {});
        if (gridFsId) {
            // Do not remove a file when the database cannot confirm whether its metadata committed.
            const referenced = await Report.exists({gridFsId}).catch(()=>undefined);
            if (referenced === null) await unlinkReport(gridFsId).catch(()=>{});
        }
        if (req.reportId && error.code === 11000 && await Report.exists({reportId:req.reportId,ownerAppointment:req.appointment._id})) {
            return successResponse(res,201,'Report already uploaded',{reportId:req.reportId});
        }
        next(error);
    }
};

// GET /api/reports
const getReports = async (req, res, next) => {
    try {
        let reports = [];
        try {
            reports = await Report.find().select('-storagePath -gridFsId').sort({ createdAt: -1 });
        } catch (e) {
            if (process.env.VERCEL === '1') throw e;
            reports = memoryReports;
        }

        return successResponse(res, 200, 'Reports fetched successfully', reports);
    } catch (error) {
        next(error);
    }
};

// PATCH /api/reports/:id/review
const markReportReviewed = async (req, res, next) => {
    try {
        const { id } = req.params;
        let updated = null;

        try {
            if (mongoose.Types.ObjectId.isValid(id)) {
                updated = await Report.findByIdAndUpdate(id, {
                    status: 'reviewed',
                    reviewedAt: new Date(),
                    reviewedBy: req.admin ? req.admin.username : 'Admin'
                }, { returnDocument:'after' });
            }
            if (!updated) {
                updated = await Report.findOneAndUpdate({ reportId: id }, {
                    status: 'reviewed',
                    reviewedAt: new Date(),
                    reviewedBy: req.admin ? req.admin.username : 'Admin'
                }, { returnDocument:'after' });
            }
        } catch (e) {
            if (process.env.VERCEL === '1') throw e;
            updated = null;
        }

        if (!updated) {
            const item = memoryReports.find(r => r._id === id || r.reportId === id);
            if (item) {
                item.status = 'reviewed';
                item.reviewedAt = new Date().toISOString();
                item.reviewedBy = 'Admin';
                updated = item;
            }
        }

        if (!updated) {
            return errorResponse(res, 404, 'Report record not found.');
        }

        return successResponse(res, 200, 'Report marked as reviewed', updated);
    } catch (error) {
        next(error);
    }
};

// GET /api/reports/:id/download
const downloadReportFile = async (req, res, next) => {
    try {
        const { id } = req.params;
        let report = null;

        try {
            if (mongoose.Types.ObjectId.isValid(id)) {
                report = await Report.findById(id);
            }
            if (!report) {
                report = await Report.findOne({ reportId: id });
            }
        } catch (e) {
            if (process.env.VERCEL === '1') throw e;
            report = null;
        }

        if (!report) {
            report = memoryReports.find(r => r._id === id || r.reportId === id);
        }

        if (!report) {
            return errorResponse(res, 404, 'Report not found.');
        }

        return await downloadReport(req,res,next,report);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    uploadMedicalReport,
    getReports,
    markReportReviewed,
    downloadReportFile,
    memoryReports
};
