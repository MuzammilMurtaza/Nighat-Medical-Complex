const { createHash } = require('node:crypto');
const mongoose = require('mongoose');
const AdsLead = require('../models/AdsLead');
const LeadMessage = require('../models/LeadMessage');

const activeLead = { $nin: ['Closed', 'Not Interested', 'Converted'] };
async function runFollowUpCheck() {
    const leads = await AdsLead.find({
        followUpAt: { $lte:new Date() }, followUpStatus:'scheduled', leadStatus:activeLead
    }).sort({followUpAt:1,_id:1}).limit(25).lean();
    let sent = 0;
    for (const lead of leads) {
        const identity = createHash('sha256').update(lead._id + ':' + (lead.followUpJobId || lead.followUpAt.toISOString())).digest('hex');
        const ai = lead.conversationMode === 'AI';
        const message = ai
            ? `Hello ${lead.patientName}! This is Nighat AI Assistant from Nighat Medical Complex. Do you need help with an appointment or would you like to contact clinic staff?`
            : `Staff Follow-Up Reminder: Scheduled follow-up was due at ${lead.followUpAt.toISOString()}. Note: ${lead.followUpNotes || 'No notes'}.`;
        const match = {_id:lead._id, followUpAt:lead.followUpAt, followUpJobId:lead.followUpJobId || null,
            followUpStatus:'scheduled', leadStatus:activeLead, conversationMode:lead.conversationMode};
        if (!await AdsLead.exists(match)) continue;
        const id = new mongoose.Types.ObjectId(identity.slice(0,24));
        try {
            await LeadMessage.updateOne({_id:id}, {$setOnInsert:{
                leadId:lead._id, leadCode:lead.leadId, sender:ai?'AI':'system',
                messageType:'text', message, platformMessageId:'followup_'+identity,
                timestamp:new Date(), createdAt:new Date(), updatedAt:new Date(), deliveryStatus:ai?'sent':'delivered',
                sentBy:ai?'Nighat AI Assistant':'System Reminder',
                metadata:ai?{followUp:true,followUpNotes:lead.followUpNotes}:{followUpReminder:true}
            }}, {upsert:true, timestamps:false, runValidators:true});
        } catch (error) {
            if (error.code !== 11000 || !await LeadMessage.exists({_id:id})) throw error;
        }
        const result = await AdsLead.updateOne(match,{$set:ai
            ? {followUpStatus:'sent',leadStatus:'Follow-Up',lastMessage:message,lastMessageAt:new Date()}
            : {followUpStatus:'completed'}});
        if (ai && result.modifiedCount) sent++;
    }
    return {checked:leads.length,sent};
}

function initFollowUpScheduler() {
    let running = false;
    async function tick() {
        if (running) return;
        running = true;
        try {
            if (require('../config/database').getDBStatus()) await runFollowUpCheck();
        } catch (error) { console.error('[Follow-up]',error.name); }
        finally { running = false; }
    }
    const interval = setInterval(tick,60000).unref();
    const first = setTimeout(tick,10000).unref();
    return () => {clearInterval(interval);clearTimeout(first);};
}
module.exports = { runFollowUpCheck, initFollowUpScheduler };
