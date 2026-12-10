const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { createServer } = require('node:net');
const { rm } = require('node:fs/promises');
const mongoose = require('mongoose');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const Appointment = require('../models/Appointment');
const Report = require('../models/Report');
const Admin = require('../models/Admin');

const db = 'nighat_portal_test_' + Date.now();
const uri = 'mongodb://127.0.0.1:27017/' + db;
const key = () => randomBytes(32).toString('hex');
const secret = key();
const nap = ms => new Promise(resolve => setTimeout(resolve,ms));
const pwd = key();
let child, base;
async function boot(port) {
    child = spawn(process.execPath,['backend/server.js'],{
        cwd:path.resolve(__dirname,'../..'),
        env:{...process.env,NODE_ENV:'test',TEST_MONGODB_URI:uri,PORT:String(port),JWT_SECRET:secret,
            AI_ENABLED:'false',WHATSAPP_DELIVERY_ENABLED:'false'}
    });
    let output = '';
    child.stdout.on('data',chunk => { output += String(chunk); });
    child.stderr.on('data',chunk => { output += String(chunk); });
    base = 'http://127.0.0.1:' + port;
    for (let i=0;i<240;i++) {
        if (child.exitCode !== null) break;
        if (output.includes('[Database] Connected: ' + db)) {
            try { if ((await fetch(base+'/api/health',{signal:AbortSignal.timeout(750)})).ok) return; } catch {}
        }
        await nap(125);
    }
    throw new Error(output || 'Test server did not start');
}
async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
        const closed = new Promise(resolve => child.once('exit',resolve));
        child.kill();
        await closed;
    }
}
function client() {
    const cookies = new Map();
    return async (url,{method='GET',body,headers={}}={}) => {
        const options = { method, headers:{ Cookie:[...cookies.values()].join('; '), 'X-NMC-Patient':'1', ...headers } };
        if (body instanceof FormData) options.body=body;
        else if (body) {
            options.headers['Content-Type']='application/json';
            options.body=JSON.stringify(body);
        }
        const response = await fetch(base + url,options);
        for (const cookie of response.headers.getSetCookie()) {
            const value = cookie.split(';')[0];
            cookies.set(value.split('=')[0],value);
        }
        const type = response.headers.get('Content-Type') || '';
        return { response, status:response.status, data:type.includes('application/json') ? await response.json() : await response.text() };
    };
}
const portal = '/api/patient-portal';
async function main() {
    await mongoose.connect(uri);
    await require('../services/configureKhurram').configureKhurram();
    await Appointment.init();
    await Admin.create({username:'qa-admin',email:'qa@example.test',password:await bcrypt.hash(pwd,4)});
    const reserve = createServer();
    await new Promise(resolve => reserve.listen(0,'127.0.0.1',resolve));
    const port = reserve.address().port;
    await new Promise(resolve => reserve.close(resolve));
    await boot(port);
    const first = client(), second = client(), admin = client();
    const date = new Date(Date.now()+7*86400000);
    while (date.getUTCDay() !== 1) date.setUTCDate(date.getUTCDate()+1);
    const day = date.toISOString().slice(0,10);
    const slotUrl = '/api/appointments/slots?date=' + day + '&doctorId=dr-khurram';
    const a = { patientName:'First QA Patient',phone:'03000003456',doctorId:'dr-khurram',date:day,time:'9:00 AM',accessKey:key() };
    const b = { ...a,patientName:'Second QA Patient',phone:'03000003457',accessKey:key() };
    assert.equal((await first(portal+'/records')).data.data.verified,false);
    assert.equal((await first('/api/appointments')).status,401);
    assert.equal((await first('/api/appointments',{method:'POST',body:a})).status,401);
    const [left,right] = await Promise.all([first(portal+'/bookings',{method:'POST',body:a}),second(portal+'/bookings',{method:'POST',body:b})]);
    assert.deepEqual([left.status,right.status].sort(),[201,409]);
    const [owner,other,input,result] = left.status === 201 ? [first,second,a,left] : [second,first,b,right];
    const id = result.data.data.appointmentId;
    const legacy = '/api/appointments/' + id;
    assert.ok(result.data.data.tokenNumber);
    assert.equal((await owner(portal+'/bookings',{method:'POST',body:input})).data.data.appointmentId,id);
    assert.equal((await other(portal+'/bookings',{method:'POST',body:{...input,accessKey:key()}})).status,409);
    for (const query of [id,result.data.data.tokenNumber,input.phone]) {
        const path = '/api/appointments/search?query=' + encodeURIComponent(query);
        assert.equal((await other(path)).data.data.length,0);
        assert.ok((await owner(path)).data.data.some(item => item.appointmentId === id));
    }
    assert.equal((await other(portal+'/bookings/'+id,{method:'PATCH',body:{action:'cancel'}})).status,404);
    assert.equal((await other(legacy+'/cancel',{method:'PATCH',body:{}})).status,401);
    assert.equal((await other(legacy+'/reschedule',{method:'PATCH',body:{}})).status,401);
    assert.equal((await other(legacy+'/confirm',{method:'PATCH',body:{}})).status,401);
    assert.equal((await other(portal+'/verify',{method:'POST',body:{appointmentId:id,accessKey:key()}})).status,401);
    assert.equal((await owner(portal+'/records')).data.data.appointments[0].appointmentId,id);
    assert.ok(!(await owner(slotUrl)).data.data.slots.includes('9:00 AM'));
    console.log('PASS guest booking, cross-patient isolation, public endpoint protection and concurrent slot reservation');

    assert.equal((await admin('/api/auth/login',{method:'POST',body:{username:'qa-admin',password:pwd},headers:{'X-NMC-Admin':'1'}})).status,200);
    assert.ok((await admin('/api/appointments')).data.data.some(item => item.appointmentId === id));
    const status = value => admin(legacy + '/status',{method:'PATCH',body:{status:value},headers:{'X-NMC-Admin':'1'}});
    assert.equal((await status('pending')).status,200);
    assert.equal((await owner(portal+'/records')).data.data.appointments[0].status,'pending');
    assert.equal((await owner(portal+'/bookings/'+id,{method:'PATCH',body:{action:'confirm'},headers:{'X-NMC-Patient':'0'}})).status,403);
    assert.equal((await owner(portal+'/bookings/'+id,{method:'PATCH',body:{action:'confirm'}})).status,200);
    assert.equal((await owner(portal+'/bookings/'+id,{method:'PATCH',body:{action:'reschedule',date:day,time:'9:07 AM'}})).status,200);
    assert.ok((await owner(slotUrl)).data.data.slots.includes('9:00 AM'));
    const updated = (await admin('/api/appointments')).data.data.find(item => item.appointmentId === id);
    assert.equal(updated.time,'9:07 AM');
    assert.equal(updated.tokenNumber,result.data.data.tokenNumber);
    assert.ok(updated.confirmedAt && updated.rescheduledAt);
    assert.equal((await other(portal+'/bookings',{method:'POST',body:{...b,time:'9:14 AM',accessKey:key()}})).status,201);
    assert.equal((await owner(portal+'/bookings/'+id,{method:'PATCH',body:{action:'reschedule',date:day,time:'9:14 AM'}})).status,409);
    console.log('PASS staff login, patient confirmation, rescheduling, slot refresh and shared records');
    assert.equal((await other('/api/leads/stream')).status,401);
    const lead = await admin('/api/leads',{
        method:'POST',headers:{'X-NMC-Admin':'1'},
        body:{patientName:'Synthetic Staff Lead',phone:'03000003458',source:'manual_entry'}
    });
    assert.equal(lead.status,201);
    assert.ok((await admin('/api/leads?search=03000003458')).data.data.leads.some(item => item.phone === '03000003458'));
    assert.equal((await admin('/api/staff/inbox')).status,200);
    assert.equal((await admin('/api/staff/emergency')).status,200);
    console.log('PASS protected lead activity, manual lead management, staff inbox and emergency overview');


    const file = new FormData();
    file.append('reportFile',new Blob(['%PDF-1.7\nSynthetic test document'],{type:'application/pdf'}),'qa-report.pdf');
    const upload = which => which(portal+'/reports',{method:'POST',body:file,headers:{'X-NMC-Appointment':id}});
    assert.equal((await upload(other)).status,404);
    const uploaded = await upload(owner);
    assert.equal(uploaded.status,201);
    const report = portal+'/reports/'+uploaded.data.data.reportId;
    assert.equal((await other(report)).status,404);
    assert.equal((await owner(report)).status,200);
    const badFile = new FormData();
    badFile.append('reportFile',new Blob(['not a PDF'],{type:'application/pdf'}),'bad.pdf');
    assert.equal((await owner(portal+'/reports',{method:'POST',body:badFile,headers:{'X-NMC-Appointment':id}})).status,400);
    const stored = await Report.findOne({ reportId:uploaded.data.data.reportId });
    assert.equal((await other('/uploads/medical-reports/'+stored.storedFileName)).status,404);
    console.log('PASS report upload, format validation, patient-only downloads and static URL isolation');

    assert.equal((await owner(portal+'/bookings/'+id,{method:'PATCH',body:{action:'cancel'}})).status,200);
    assert.ok((await owner(slotUrl)).data.data.slots.includes('9:07 AM'));
    assert.ok((await Appointment.findOne({appointmentId:id})).cancelledAt);
    const terminal = await admin(legacy+'/reschedule',{method:'PATCH',headers:{'X-NMC-Admin':'1'},body:{date:day,time:'9:21 AM'}});
    assert.equal(terminal.status,409);
    assert.equal((await status('confirmed')).status,409);

    const recovery = await admin(legacy+'/recovery',{method:'POST',headers:{'X-NMC-Admin':'1'}});
    assert.equal(recovery.status,200);
    assert.equal((await owner(portal+'/records')).data.data.verified,false);
    assert.equal((await other(portal+'/verify',{method:'POST',body:{appointmentId:id,accessKey:recovery.data.data.accessKey}})).status,200);
    await stop();
    await boot(port);
    const records = (await other(portal+'/records')).data.data;
    assert.equal(records.appointments.find(item => item.appointmentId === id).status,'cancelled');
    assert.equal(records.reports[0].reportId,uploaded.data.data.reportId);
    await rm(stored.storagePath);
    console.log('PASS cancellation, staff-assisted credential rotation, verification, report history and persistence after restart');
}
main().catch(error => { console.error(error); process.exitCode=1; }).finally(async () => {
    await stop();
    if (mongoose.connection.name === db) {
        for (const report of await Report.find()) await rm(report.storagePath,{force:true});
        await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
});
