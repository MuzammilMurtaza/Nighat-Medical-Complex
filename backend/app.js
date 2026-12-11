const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('./config/environment');

const errorHandler = require('./middleware/errorHandler');

const appointmentRoutes = require('./routes/appointmentRoutes');
const patientRoutes = require('./routes/patientRoutes');
const reportRoutes = require('./routes/reportRoutes');
const adminRoutes = require('./routes/adminRoutes');
const clinicRoutes = require('./routes/clinicRoutes');
const treatmentRoutes = require('./routes/treatmentRoutes');
const consultationRoutes = require('./routes/consultationRoutes');
const staffRoutes = require('./routes/staffRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const leadRoutes = require('./routes/leadRoutes');

const app = express();



// Production Security & Utility Middleware
const production = process.env.NODE_ENV === 'production';
if (process.env.VERCEL === '1') app.set('trust proxy', 1);
else if (process.env.NMC_TRUST_PROXY) app.set('trust proxy', process.env.NMC_TRUST_PROXY);
app.use(helmet({
    contentSecurityPolicy: production ? { directives: {
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'",'data:','blob:'],
        objectSrc: ["'none'"]
    } } : false,
    strictTransportSecurity: production
}));
app.use(cors({
    origin: (origin, callback) => callback(null, !!origin && origin === process.env.FRONTEND_URL),
    credentials: true
}));
app.use(express.json({ limit: process.env.VERCEL === '1' ? '4mb' : '10mb', verify: (req, res, buffer) => {
    if (req.originalUrl.split('?')[0] === '/api/leads/webhook') req.rawBody = Buffer.from(buffer);
} }));
app.use(express.urlencoded({ extended: true, limit: process.env.VERCEL === '1' ? '4mb' : '10mb' }));
morgan.token('route-path', req => req.route?.path?.toString() || 'unmatched');
app.use(morgan(':method :route-path :status :response-time ms'));

const { connectDB, getDBStatus } = require('./config/database');
const serverless = process.env.VERCEL === '1';
if (serverless) {
    app.use('/api', async (req, res, next) => {
        if (req.path === '/health' || req.path === '/cron/follow-ups') return next();
        if ((process.env.JWT_SECRET || '').length < 32 || !await connectDB()) {
            return res.status(503).set('Cache-Control','no-store').json({success:false,message:'Clinic database is unavailable.'});
        }
        next();
    });
}
app.get('/api/cron/follow-ups', require('./middleware/followUpCron'));
app.get('/api/report-config', (req,res) => res.json({
    success:true, data:{
        maxUploadBytes:require('./middleware/uploadMiddleware').maxReportBytes,
        directUploadBytes:require('./middleware/uploadMiddleware').maxUploadBytes,
        chunkBytes:require('./middleware/reportParts').chunkBytes
    }
}));

// API Routes
app.use('/api/patient-portal', require('./routes/patientPortalRoutes'));
app.use('/api/appointments', appointmentRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/auth', adminRoutes);
app.use('/api/knowledge', require('./routes/knowledgeRoutes'));
app.use('/api/clinics', clinicRoutes);
app.use('/api/treatments', treatmentRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/leads', leadRoutes);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        project: 'Nighat Medical Complex',
        timestamp: new Date().toISOString()
    });
});

app.get('/api/ready', (req,res) => {
    const ready = getDBStatus();
    res.set('Cache-Control','no-store').status(ready?200:503).json({ready});
});

// Serve the SPA only for page routes. API and download misses retain their own status.
const frontend = path.resolve(__dirname, '../frontend/dist');
const legacy = process.env.NMC_LEGACY_FRONTEND === 'true';
if (!serverless && legacy && process.env.NODE_ENV !== 'production') {
    app.use('/patient', express.static(path.join(__dirname, '../docs/legacy/frontend/patient')));
    app.use('/admin', express.static(path.join(__dirname, '../docs/legacy/frontend/admin')));
    app.get('/', (req,res) => res.redirect('/patient/index.html'));
} else if (!serverless) {
    app.use('/assets', express.static(path.join(frontend,'assets'), { immutable:true, maxAge:'1y' }));
    app.get(/^\/(?:patient(?:\/index\.html)?|admin(?:\/[a-z-]+(?:\.html)?)?)?\/?$/, (req,res,next) => {
        res.set('Cache-Control','no-cache');
        res.sendFile(path.join(frontend,'index.html'), error => {
            if (!error) return;
            if (error.code === 'ENOENT') return res.status(503).send('Build the frontend or use the Vite development server.');
            next(error);
        });
    });
}

app.use('/api',(req,res)=>res.status(404).json({success:false,message:'API route not found.'}));

// Central Error Handler Middleware
app.use(errorHandler);

module.exports = app;
