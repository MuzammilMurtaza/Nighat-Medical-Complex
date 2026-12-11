const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { cloudReports, transferLimit } = require('../services/reportStorage');
const configured = Number(process.env.MAX_UPLOAD_SIZE);
const maxReportBytes = Number.isSafeInteger(configured) && configured > 0 ? Math.min(configured,10 * 1024 * 1024) : 10 * 1024 * 1024;
const maxUploadBytes = process.env.VERCEL === '1' ? Math.min(maxReportBytes,transferLimit) : maxReportBytes;

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = process.env.NMC_REPORT_DIR ? path.resolve(process.env.NMC_REPORT_DIR) : path.join(__dirname, '../uploads/medical-reports');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = crypto.randomBytes(16).toString('hex');
        const ext = path.extname(file.originalname).toLowerCase();
        const sanitizedBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
        cb(null, `${Date.now()}_${sanitizedBase}_${uniqueSuffix}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];
    const allowedMimeTypes = { '.pdf': ['application/pdf'], '.jpg': ['image/jpeg','image/pjpeg'], '.jpeg': ['image/jpeg','image/pjpeg'], '.png': ['image/png'] };

    const ext = path.extname(file.originalname).toLowerCase();

    if (allowedExtensions.includes(ext) && allowedMimeTypes[ext].includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(Object.assign(new Error('Invalid file format. Only PDF, JPG, JPEG, and PNG files are allowed.'),{ statusCode:400 }), false);
    }
};

const uploadReport = multer({
    storage: cloudReports ? multer.memoryStorage() : storage,
    fileFilter,
    limits: {
        files: 1,
        fields: 10,
        fieldSize: 4096,
        fileSize: maxUploadBytes
    }
});

module.exports = { uploadReport, maxUploadBytes, maxReportBytes };
