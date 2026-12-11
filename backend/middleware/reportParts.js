const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const multer = require('multer');
const { maxUploadBytes, maxReportBytes } = require('./uploadMiddleware');
const { cloudReports } = require('../services/reportStorage');
const { uploadMedicalReport } = require('../controllers/reportController');
const Report = require('../models/Report');
const { errorResponse, successResponse } = require('../utils/response');

const chunkBytes = 2 * 1024 * 1024;
const receiveChunk = multer({storage:multer.memoryStorage(),limits:{fileSize:chunkBytes,files:1,fields:5,fieldSize:512,parts:7}}).single('chunk');
let ttlIndex;

async function receiveReportPart(req,res,next) {
    try {
        if (!cloudReports || maxReportBytes <= maxUploadBytes) return errorResponse(res,404,'Chunked upload unavailable.');
        const { uploadId, part, size, fileName, mimeType } = req.body;
        if (typeof uploadId !== 'string' || !/^[a-f0-9]{64}$/.test(uploadId) ||
            typeof fileName !== 'string' || !fileName || typeof mimeType !== 'string' || !mimeType) {
            return errorResponse(res,400,'Invalid report upload metadata.');
        }
        const total = Number(size), index = Number(part);
        if (!Number.isSafeInteger(total) || total <= maxUploadBytes || total > maxReportBytes ||
            !Number.isSafeInteger(index) || index < 0 || index * chunkBytes >= total ||
            req.file?.size !== Math.min(chunkBytes,total-index*chunkBytes)) {
            return errorResponse(res,400,'Invalid report upload part.');
        }
        const owner = String(req.appointment._id);
        const base = createHash('sha256').update(owner+':'+uploadId).digest('hex');
        const reportId = 'REP-' + base;
        const prior = await Report.findOne({reportId,ownerAppointment:req.appointment._id}).select('reportId');
        if (prior) return successResponse(res,201,'Report already uploaded',{reportId});
        const collection = mongoose.connection.db.collection('reportUploadParts');
        ttlIndex ||= collection.createIndex({expiresAt:1},{expireAfterSeconds:0}).catch(error => {
            ttlIndex = undefined;
            throw error;
        });
        await ttlIndex;
        await collection.updateOne({_id:base+':'+index},{$set:{
            base,index,total,fileName,mimeType,bytes:req.file.buffer,expiresAt:new Date(Date.now()+30*60000)
        }},{upsert:true});
        if (index !== Math.ceil(total/chunkBytes)-1) return successResponse(res,200,'Part received');
        const parts = await collection.find({base,expiresAt:{$gt:new Date()}}).sort({index:1}).toArray();
        if (parts.length !== Math.ceil(total/chunkBytes) || parts.some((item,i) =>
            item.index !== i || item.total !== total || item.fileName !== fileName || item.mimeType !== mimeType ||
            item.bytes.length() !== Math.min(chunkBytes,total-i*chunkBytes))) {
            return errorResponse(res,409,'Parts are missing or inconsistent. Restart the upload.');
        }
        req.file = {buffer:Buffer.concat(parts.map(item=>Buffer.from(item.bytes.value()))),originalname:fileName,mimetype:mimeType,size:total};
        req.reportId = reportId;
        await uploadMedicalReport(req,res,next);
        if (res.statusCode === 201) await collection.deleteMany({base}).catch(()=>{});
    } catch(error) { next(error); }
}
module.exports = {chunkBytes,receiveChunk,receiveReportPart};
