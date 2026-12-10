const jwt = require('jsonwebtoken');
const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const Appointment = require('../models/Appointment');
const { errorResponse } = require('../utils/response');

const cookieName = 'nmcPatient';
const cookie = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api' };
const validKey = key => typeof key === 'string' && /^[a-f0-9]{64}$/.test(key);
const hashKey = key => createHash('sha256').update(key).digest('hex');
const makeKey = () => randomBytes(32).toString('hex');
function matches(hash, key) {
    return validKey(hash) && validKey(key) && timingSafeEqual(Buffer.from(hash), Buffer.from(hashKey(key)));
}
function grants(req) {
    const token = req.headers.cookie?.split(';').map(item => item.trim()).find(item => item.startsWith(cookieName + '='));
    if (!token || !process.env.JWT_SECRET) return [];
    try {
        const session = jwt.verify(token.slice(cookieName.length + 1), process.env.JWT_SECRET, {
            algorithms: ['HS256'], audience: 'nmc-patient'
        });
        return Array.isArray(session.grants) ? session.grants : [];
    } catch {
        return [];
    }
}
function scope(granted) {
    return { $or: granted.length ? granted.map(([appointmentId, accessHash]) => ({ appointmentId, accessHash })) : [{ _id: null }] };
}
function grant(req, res, appointmentId, key) {
    const entries = grants(req).filter(([id]) => id !== appointmentId);
    entries.push([appointmentId, hashKey(key)]);
    const token = jwt.sign({ grants: entries.slice(-16) }, process.env.JWT_SECRET, { audience: 'nmc-patient', expiresIn: '2h' });
    res.cookie(cookieName, token, { ...cookie, maxAge: 7200000 });
}
function protectWrite(req, res, next) {
    if (req.get('X-NMC-Patient') !== '1') return errorResponse(res, 403, 'Patient request header required.');
    if (!process.env.JWT_SECRET) return errorResponse(res, 503, 'Patient access is unavailable.');
    next();
}
async function owned(req, res, next) {
    try {
        const id = req.params.id || req.get('X-NMC-Appointment');
        req.appointment = await Appointment.findOne({ ...scope(grants(req)), appointmentId: id || null }).select('+accessHash');
        if (!req.appointment) return errorResponse(res, 404, 'Verified appointment required.');
        next();
    } catch (error) {
        next(error);
    }
}
function signOut(res) {
    res.clearCookie(cookieName, cookie);
}
module.exports = { grants, scope, grant, validKey, hashKey, matches, makeKey, protectWrite, owned, signOut };
