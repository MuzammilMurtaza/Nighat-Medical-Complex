const { timingSafeEqual } = require('node:crypto');
const { connectDB } = require('../config/database');
const { runFollowUpCheck } = require('../services/leadFollowUpService');

module.exports = async function followUpCron(req,res,next) {
    res.set('Cache-Control','no-store');
    const secret = process.env.CRON_SECRET || '';
    const actual = Buffer.from(req.get('Authorization') || '');
    const expected = Buffer.from('Bearer '+secret);
    if (secret.length < 16 || actual.length !== expected.length || !timingSafeEqual(actual,expected)) {
        return res.status(401).json({success:false,message:'Unauthorized'});
    }
    try {
        if (!await connectDB()) return res.status(503).json({success:false,message:'Clinic database is unavailable.'});
        res.json({success:true,data:await runFollowUpCheck()});
    } catch (error) { next(error); }
};
