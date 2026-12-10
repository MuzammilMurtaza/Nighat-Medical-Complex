const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const { successResponse, errorResponse } = require('../utils/response');

const adminLogin = async (req, res, next) => {
    try {
        const { username, password, email } = req.body;
        const loginQuery = username || email || '';

        if (!process.env.JWT_SECRET) return errorResponse(res, 503, 'Staff authentication is unavailable.');
        const identifier = loginQuery.trim().toLowerCase();
        const adminUser = await Admin.findOne({ $or: [{username:identifier},{email:identifier}] });

        if (!adminUser || adminUser.active === false || !['admin','doctor','staff'].includes(adminUser.role) || !await adminUser.comparePassword(password)) {
            return errorResponse(res,401,'Invalid username/email or password credentials.');
        }

        const token = jwt.sign(
            { id: adminUser._id, username: adminUser.username, role: adminUser.role, version: adminUser.sessionVersion ?? 0 },
            process.env.JWT_SECRET,
            { audience: 'nmc-admin', expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        // Development & production safe auth cookie
        try {
            res.cookie('adminToken', token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                path: '/api',
                maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
            });
        } catch (e) {}

        res.set('Cache-Control','no-store');
        return successResponse(res, 200, 'Admin login successful', {
            ...(req.get('X-NMC-Admin') === '1' ? {} : { token }),
            admin: {
                id: adminUser._id,
                username: adminUser.username,
                email: adminUser.email,
                name: adminUser.name,
                role: adminUser.role
            }
        });
    } catch (error) {
        next(error);
    }
};

const getMe = async (req, res, next) => {
    try {
        return successResponse(res, 200, 'Current admin details', {
            admin: req.admin
        });
    } catch (error) {
        next(error);
    }
};

const adminLogout = async (req, res, next) => {
    try {
        await Admin.updateOne({ _id:req.admin._id }, { $inc:{ sessionVersion:1 } });
        try {
            res.clearCookie('adminToken', { path:'/api', sameSite:'strict', secure:process.env.NODE_ENV === 'production', httpOnly:true });
        } catch (e) {}
        return successResponse(res, 200, 'Logged out successfully');
    } catch (error) {
        next(error);
    }
};

module.exports = { adminLogin, getMe, adminLogout };
