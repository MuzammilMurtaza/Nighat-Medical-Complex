const assert = require('node:assert/strict');
const { createHmac, randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const request = require('supertest');
process.env.VERCEL = '1';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.CRON_SECRET = randomBytes(32).toString('hex');
process.env.TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017/nighat_vercel_test_' + Date.now();
const entrypoints = [
    require('../../api/[segment1]'),
    require('../../api/[segment1]/[segment2]'),
    require('../../api/[segment1]/[segment2]/[segment3]'),
    require('../../api/[segment1]/[segment2]/[segment3]/[segment4]')
];
const expressApp = require('../app');
assert.ok(entrypoints.every(handler => handler === expressApp), 'Every Vercel entrypoint must directly export Express');
assert.equal(require('../../vercel.json').functions['api/**/*.js'].maxDuration,60);

// Route by the same segment depth as the filesystem, handing requests over untouched.
const app = (req,res) => {
    const path = req.url.split('?')[0];
    const depth = path.split('/').filter(Boolean).length - 1;
    const handler = path.startsWith('/api/') && entrypoints[depth-1];
    if (handler) return handler(req,res);
    res.writeHead(404,{'Content-Type':'text/plain'}).end('No matching function entrypoint');
};
const json = response => assert.match(response.headers['content-type'],/^application\/json\b/);
const db = new URL(process.env.TEST_MONGODB_URI).pathname.slice(1);
const Appointment = require('../models/Appointment');
const Report = require('../models/Report');
const AdsLead = require('../models/AdsLead');
const LeadMessage = require('../models/LeadMessage');
const { hashKey } = require('../middleware/patientAccess');
const { chunkBytes } = require('../middleware/reportParts');
const portal = '/api/patient-portal';

async function main() {
    await request(app).get('/api/health').expect(200);
    assert.equal(mongoose.connection.readyState,0);
    await request(app).get('/api/cron/follow-ups').expect(401);
    await Promise.all(Array.from({length:3},()=>request(app).get('/api/ready').expect(200)));
    assert.equal(mongoose.connection.name,db);
    await request(app).get('/api/knowledge').expect(200).expect(json);
    await request(app).get(portal+'/records').expect(200).expect(json);
    await request(app).get(portal+'/clinic-status').expect(200).expect(json);
    await require('../services/configureKhurram').configureKhurram();
    const monday = new Date(Date.now()+7*86400000);
    while (monday.getUTCDay()!==1) monday.setUTCDate(monday.getUTCDate()+1);
    const slots = await request(app).get('/api/appointments/slots')
        .query({date:monday.toISOString().slice(0,10),doctorId:'dr-khurram'}).expect(200).expect(json);
    assert.equal(slots.body.data.slots.length,30);
    await request(app).get('/api/auth/me').expect(401).expect(json);
    await request(app).get('/api/staff/inbox/missing/takeover').expect(404).expect(json);
    await request(app).post('/api/staff/inbox/missing/takeover').send({}).expect(401).expect(json);
    await request(app).get('/api/staff/chat/messages').set('X-NMC-Patient','1').expect(200).expect(json);
    await request(app).patch('/api/appointments/missing/status').send({status:'cancelled'}).expect(401).expect(json);
    await request(app).delete('/api/clinics/off-days/missing').expect(401).expect(json);

    process.env.META_APP_SECRET = randomBytes(32).toString('hex');
    const rawWebhook = '{  "object": "page", "entry": [] }';
    const signature = createHmac('sha256',process.env.META_APP_SECRET).update(rawWebhook).digest('hex');
    await request(app).post('/api/leads/webhook?source=fixture')
        .set('X-Hub-Signature-256','sha256='+signature).type('json').send(rawWebhook).expect(200).expect(json);
    const accessKey = randomBytes(32).toString('hex');
    const appointmentId = 'TEST-VERCEL-REPORT';
    const owner = request.agent(app);
    await Appointment.create({appointmentId,tokenNumber:'1',patientName:'Synthetic Patient',
        phone:'03000001111',date:'2099-01-01',time:'9:00 AM',accessHash:hashKey(accessKey)});
    await owner.post(portal+'/verify').set('X-NMC-Patient','1').send({appointmentId,accessKey}).expect(200);
    const data = Buffer.alloc(5*1024*1024+13,21);
    data.write('%PDF-1.7');
    await owner.post(portal+'/reports').set('X-NMC-Patient','1').set('X-NMC-Appointment',appointmentId)
        .attach('reportFile',data,{filename:'synthetic.pdf',contentType:'application/pdf'}).expect(400);
    const uploadId = randomBytes(32).toString('hex');
    const part = index => owner.post(portal+'/reports/parts').set('X-NMC-Patient','1')
        .set('X-NMC-Appointment',appointmentId)
        .field('uploadId',uploadId).field('part',String(index)).field('size',String(data.length))
        .field('fileName','synthetic.pdf').field('mimeType','application/pdf')
        .attach('chunk',data.subarray(index*chunkBytes,(index+1)*chunkBytes),'part.bin');
    await part(2).expect(409);
    await part(0).expect(200);
    await part(1).expect(200);
    const uploaded = await part(2).expect(201);
    await part(2).expect(201);
    const {reportId} = uploaded.body.data;
    assert.equal(await Report.countDocuments({reportId}),1);
    assert.equal(await mongoose.connection.db.collection('medicalReports.files').countDocuments(),1);
    const download = portal+'/reports/'+reportId;
    await request(app).get(download).set('Range','bytes=0-1023').expect(404);
    await owner.get(download).expect(413);
    await owner.get(download).set('Range','bytes=99999999-99999999').expect(416);
    const saved = [];
    for (let start=0;start<data.length;start+=chunkBytes) {
        const response=await owner.get(download).set('Range','bytes='+start+'-'+(start+chunkBytes-1)).expect(206);
        saved.push(response.body);
    }
    assert.deepEqual(Buffer.concat(saved),data);
    const staff = request.agent(app);
    const password = randomBytes(24).toString('hex');
    await require('../models/Admin').create({username:'vercel-audit',email:'vercel-audit@example.test',
        password:await require('bcryptjs').hash(password,4)});
    await staff.post('/api/auth/login').set('X-NMC-Admin','1').send({username:'vercel-audit',password}).expect(200).expect(json);
    await staff.get('/api/auth/me').expect(200).expect(json);
    await staff.patch('/api/appointments/'+appointmentId+'/status').set('X-NMC-Admin','1')
        .send({status:'confirmed'}).expect(200).expect(json);
    await request(app).get('/api/reports/'+reportId+'/download').expect(401);
    const staffPart = await staff.get('/api/reports/'+reportId+'/download').set('Range','bytes=0-1023').expect(206);
    assert.deepEqual(staffPart.body,data.subarray(0,1024));
    console.log('PASS serverless cold readiness, private GridFS, upload retries, size cap and byte ranges');

    for (const mode of ['AI','MANUAL']) await AdsLead.create({
        leadId:'SYNTHETIC-'+mode,patientName:'Synthetic Lead',phone:'03000002222',
        conversationMode:mode,followUpAt:new Date(Date.now()-10000),followUpStatus:'scheduled'
    });
    const cron = () => request(app).get('/api/cron/follow-ups').set('Authorization','Bearer '+process.env.CRON_SECRET).expect(200);
    await Promise.all([cron(),cron()]);
    await cron();
    assert.equal(await LeadMessage.countDocuments(),2);
    assert.equal(await AdsLead.countDocuments({followUpStatus:'sent'}),1);
    assert.equal(await AdsLead.countDocuments({followUpStatus:'completed'}),1);
    const ttl = await mongoose.connection.db.collection('requestRateLimits').indexes();
    assert.ok(ttl.some(item=>item.expireAfterSeconds===0));
    let limited = false;
    for (let index=0;index<10 && !limited;index++) {
        const response = await request(app).post(portal+'/verify').set('X-NMC-Patient','1').send({});
        assert.ok([400,429].includes(response.status));
        limited = response.status===429;
    }
    assert.ok(limited);
    console.log('PASS protected overlapping cron runs and shared MongoDB rate limit storage');
}
main().catch(error=>{ console.error(error);process.exitCode=1; }).finally(async()=>{
    if (mongoose.connection.name===db && db.startsWith('nighat_vercel_test_')) await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
});
