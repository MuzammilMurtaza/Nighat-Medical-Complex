const mongoose = require('mongoose');
const { pipeline } = require('node:stream/promises');
const { Readable } = require('node:stream');
const { errorResponse } = require('../utils/response');

const vercel = process.env.VERCEL === '1';
const cloudReports = vercel || process.env.NMC_REPORT_STORAGE === 'gridfs';
const transferLimit = 4 * 1024 * 1024;

function bucket() {
    return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'medicalReports' });
}
async function storeReport(bytes, name) {
    const storage = bucket();
    const stream = storage.openUploadStream(name);
    try {
        await pipeline(Readable.from(bytes), stream);
        return stream.id;
    } catch (error) {
        await storage.delete(stream.id).catch(() => {});
        throw error;
    }
}
async function unlinkReport(id) {
    await bucket().delete(id);
}
async function downloadReport(req, res, next, report) {
    if (!report.gridFsId) {
        if (vercel || !report.storagePath) return errorResponse(res,404,'Report file unavailable.');
        return res.download(require('node:path').resolve(report.storagePath), report.originalFileName, error => {
            if (error) next(error);
        });
    }
    const storage = bucket();
    const file = await storage.find({_id:report.gridFsId}).next();
    if (!file) return errorResponse(res,404,'Report file unavailable.');
    let start = 0;
    let end = file.length;
    const range = req.get('Range');
    if (range) {
        const match = /^bytes=(\d+)-(\d+)$/.exec(range);
        if (match) {
            start = Number(match[1]);
            end = Math.min(Number(match[2])+1, file.length);
        }
        if (!match || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= end) {
            return res.status(416).set('Content-Range','bytes */'+file.length).end();
        }
    }
    if (vercel && end-start > transferLimit) return errorResponse(res,413,'Request the file in ranges of up to 4 MiB.');
    res.attachment(report.originalFileName).set({
        'Cache-Control':'private, no-store',
        'Content-Type':'application/octet-stream',
        'Content-Length':String(end-start),
        'Accept-Ranges':'bytes'
    });
    if (range) res.status(206).set('Content-Range',`bytes ${start}-${end-1}/${file.length}`);
    if (req.method === 'HEAD') return res.end();
    try {
        await pipeline(storage.openDownloadStream(report.gridFsId,{start,end}),res);
    } catch (error) {
        if (!res.destroyed) next(error);
    }
}
module.exports = { cloudReports, transferLimit, storeReport, unlinkReport, downloadReport };
