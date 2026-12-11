const express = require('express');
const router = express.Router();
const {
    handlePatientMessage,
    syncPatientChat,
    requestHandover,
    getStaffInbox,
    getStaffConversation,
    takeoverConversation,
    returnToAI,
    sendManualReply,
    updateStaffMessageStatus,
    createEmergencyAlert,
    getEmergencyAlerts,
    updateEmergencyAlertStatus
} = require('../controllers/staffController');
const { protectAdmin } = require('../middleware/authMiddleware');

const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
function patientChat(req, res, next) {
    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(503).json({ success: false, message: 'Chat is unavailable.' });
    const supplied = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith('nmcChat='));
    try {
        req.patientChatId = jwt.verify(supplied?.slice(8), secret, { algorithms: ['HS256'], audience: 'nmc-chat' }).sub;
    } catch {
        if (req.get('X-NMC-Patient') !== '1') return res.status(400).json({ success: false, message: 'A private chat session is required.' });
        req.patientChatId = 'sess_' + randomUUID();
        const token = jwt.sign({}, secret, { audience: 'nmc-chat', subject: req.patientChatId, expiresIn: '12h' });
        res.cookie('nmcChat', token, { httpOnly:true, sameSite:'strict', secure:process.env.NODE_ENV === 'production', path:'/api/staff', maxAge:43200000 });
    }
    res.set('Cache-Control','no-store');
    next();
}
function chatWrite(req, res, next) {
    if (req.get('X-NMC-Patient') !== '1') return res.status(403).json({ success:false, message:'Patient request header required.' });
    patientChat(req, res, next);
}

router.post('/chat/message', require('../middleware/clinicRateLimit')('chat',{ windowMs: 60000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }), chatWrite, handlePatientMessage);
router.get('/chat/messages', patientChat, syncPatientChat);
router.get('/chat/sync', patientChat, syncPatientChat);
router.post('/handover', chatWrite, requestHandover);

// Doctor & Staff Inbox Management Endpoints (Protected for authorized doctor/admin)
router.get('/inbox', protectAdmin, getStaffInbox);
router.get('/inbox/:id', protectAdmin, getStaffConversation);
router.post('/inbox/:id/takeover', protectAdmin, takeoverConversation);
router.post('/inbox/:id/return-ai', protectAdmin, returnToAI);
router.post('/inbox/:id/reply', protectAdmin, sendManualReply);
router.patch('/inbox/:id', protectAdmin, updateStaffMessageStatus);

// Emergency Alert Endpoints
router.post('/emergency', createEmergencyAlert);
router.get('/emergency', protectAdmin, getEmergencyAlerts);
router.patch('/emergency/:id', protectAdmin, updateEmergencyAlertStatus);

module.exports = router;
