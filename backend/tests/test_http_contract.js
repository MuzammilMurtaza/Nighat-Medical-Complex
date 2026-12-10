const assert = require('node:assert/strict');
const { createHmac, randomBytes } = require('node:crypto');
const { after, test } = require('node:test');
const request = require('supertest');
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.AI_ENABLED = 'false';
process.env.WHATSAPP_DELIVERY_ENABLED = 'false';
const app = require('../app');

test('former anonymous appointment and staff endpoints require session credentials', async () => {
    for (const target of ['/api/appointments/a/cancel','/api/appointments/a/confirm','/api/appointments/a/reschedule']) {
        await request(app).patch(target).send({}).expect(401);
    }
    await request(app).get('/api/leads/stream').expect(401);
    await request(app).get('/api/reports/example/download').expect(401);
    const result = await request(app).get('/api/patient-portal/records').expect(200);
    assert.equal(result.body.data.verified,false);
});
test('caller-provided chat IDs and writes without the patient request header cannot establish access', async () => {
    await request(app).get('/api/staff/chat/messages').query({sessionId:'caller-controlled-session'}).expect(400);
    await request(app).post('/api/staff/chat/message').send({message:'Hello'}).expect(403);
    const response = await request(app).get('/api/staff/chat/messages').set('X-NMC-Patient','1').expect(200);
    assert.match(response.headers['set-cookie'][0],/^nmcChat=/);
    assert.match(response.headers['set-cookie'][0],/HttpOnly.*SameSite=Strict/i);
});
test('retired webhook placeholders fail closed and configured verification still works', async () => {
    process.env.META_VERIFY_TOKEN='dr_zaheer_retired_placeholder';
    const endpoint='/api/leads/webhook';
    const challenge={'hub.mode':'subscribe','hub.verify_token':process.env.META_VERIFY_TOKEN,'hub.challenge':'local-qa'};
    await request(app).get(endpoint).query(challenge).expect(503);
    process.env.META_VERIFY_TOKEN=randomBytes(32).toString('hex');
    await request(app).get(endpoint).query({...challenge,'hub.verify_token':process.env.META_VERIFY_TOKEN}).expect(200,'local-qa');
    process.env.META_APP_SECRET=randomBytes(32).toString('hex');
    await request(app).post(endpoint).send({entry:[]}).expect(403);
    const input=JSON.stringify({object:'page',entry:[]});
    const digest=createHmac('sha256',process.env.META_APP_SECRET).update(input).digest('hex');
    await request(app).post(endpoint).set('x-hub-signature-256','sha256='+digest).type('json').send(input).expect(200);
});
test('consultation requests validate input and never acknowledge a nonpersistent write', async () => {
    await request(app).post('/api/consultations').send({}).expect(400);
    await request(app).post('/api/consultations').send({
        patientName:'Synthetic Consultation',phone:'03000003331',preferredDate:'2099-01-01',preferredTime:'09:00'
    }).expect(503);
});
after(async()=>require('mongoose').disconnect());

