const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { errorResponse } = require('../utils/response');

const protectAdmin = async (req, res, next) => {
    const bearer = req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
    const cookie = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith('adminToken='));
    const safe = ['GET','HEAD'].includes(req.method) || req.get('X-NMC-Admin') === '1';
    const token = bearer || (safe ? cookie?.slice('adminToken='.length) : null);
    try {
        const secret = process.env.JWT_SECRET;
        if (!token || !secret) throw new Error('Missing credentials');
        const claims = jwt.verify(token, secret, { algorithms: ['HS256'], audience: 'nmc-admin' });
        const admin = await Admin.findById(claims.id).select('-password');
        if (!admin || admin.active === false || (claims.version ?? 0) !== (admin.sessionVersion ?? 0) || !['admin','doctor','staff'].includes(admin.role)) throw new Error('Unknown staff account');
        res.set('Cache-Control', 'no-store');
        req.admin = admin;
        next();
    } catch {
        return errorResponse(res, 401, 'Valid staff credentials required.');
    }
};

function requireAdministrator(req,res,next) {
    if (req.admin?.role !== 'admin') return errorResponse(res,403,'Administrator permissions required.');
    next();
}
module.exports = { protectAdmin, requireAdministrator };
