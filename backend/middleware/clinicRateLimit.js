const { createHmac } = require('node:crypto');
const mongoose = require('mongoose');
const { rateLimit } = require('express-rate-limit');

module.exports = function clinicRateLimit(namespace, options) {
    if (process.env.VERCEL !== '1') return rateLimit(options);
    let index;
    return async (req,res,next) => {
        try {
            const collection = mongoose.connection.db.collection('requestRateLimits');
            index ||= collection.createIndex({expiresAt:1},{expireAfterSeconds:0}).catch(error => {
                index = undefined;
                throw error;
            });
            await index;
            const ip = req.ip;
            const now = Date.now();
            const end = (Math.floor(now/options.windowMs)+1)*options.windowMs;
            const key = createHmac('sha256',process.env.JWT_SECRET).update(namespace+':'+ip+':'+end).digest('hex');
            const update = {$inc:{hits:1},$setOnInsert:{expiresAt:new Date(end)}};
            let result;
            try {
                result = await collection.findOneAndUpdate({_id:key},update,{upsert:true,returnDocument:'after'});
            } catch (error) {
                if (error.code !== 11000) throw error;
                result = await collection.findOneAndUpdate({_id:key},update,{returnDocument:'after'});
            }
            if (result.hits > options.limit) {
                res.set('Retry-After',String(Math.ceil((end-now)/1000)));
                return res.status(429).json({success:false,message:'Too many requests. Please try again shortly.'});
            }
            next();
        } catch (error) { next(error); }
    };
};
