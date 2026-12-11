// Requires the existing local Playwright/Chrome QA installation. Synthetic inference only.
const playwright = require('playwright-core');
const engine = process.env.NMC_BROWSER_ENGINE || 'chromium';
const mongoose = require('mongoose');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../..');
const db = 'nighat_ai_browser_test_' + Date.now();
const uri = 'mongodb://127.0.0.1:27017/' + db;
const requests = [];
const results = [];
const timingsMs = {};
let child, browser;
const transport = http.createServer(async (req, res) => {
    let data = ''; for await (const chunk of req) data += chunk;
    const body = JSON.parse(data), input = JSON.parse(body.contents[0].parts[0].text);
    requests.push(input);
    const message = input.message;
    const language = /[\u0600-\u06ff]/.test(message) ? 'urdu' : /un ki|bata dein/i.test(message) ? 'roman_urdu' : 'english';
    const book = /arrange a visit/i.test(message);
    const topic = /professional|qualification|un ki/i.test(message) ? 'doctors' : 'hours';
    const plan = { intent: book ? 'book' : 'information', language, topic: book ? 'none' : topic, factIds: book ? [] : [topic] };
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ responseId: 'synthetic-browser-' + requests.length,
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(plan) }] } }] }));
});
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function main() {
    const providerPort = await listen(transport);
    const reserve = http.createServer(); const appPort = await listen(reserve); await new Promise(resolve => reserve.close(resolve));
    await mongoose.connect(uri);
    await require('../services/configureKhurram').configureKhurram();
    const password = 'Qa-' + require('node:crypto').randomUUID();
    await require('../models/Admin').create({
        username:'qa-browser',email:'qa-browser@example.test',
        password:await require('bcryptjs').hash(password,4)
    });
    child = spawn(process.execPath, ['-r', path.join(__dirname, 'helpers/syntheticProvider.cjs'), 'backend/server.js'], {
        cwd: root, env: { ...process.env, NODE_ENV: 'test', JWT_SECRET: 'synthetic-browser-test-secret', TEST_MONGODB_URI: uri, PORT: String(appPort),
            AI_PROVIDER: 'gemini', AI_MODEL: 'gemini-3.8-flash', AI_API_KEY: 'synthetic-browser-test-not-a-key',
            AI_ENABLED: 'true', AI_PRIVACY_APPROVED: 'true', AI_PAID_SERVICE_CONFIRMED: 'true',
            AI_TIMEOUT_MS: '1000', AI_MAX_RETRIES: '0', WHATSAPP_DELIVERY_ENABLED: 'false',
            SYNTHETIC_AI_ORIGIN: 'http://127.0.0.1:' + providerPort }
    });
    let startupState = 'starting';
    child.stdout.on('data', chunk => { if (String(chunk).includes('[Database] Connected:')) startupState = 'database connected'; });
    child.stderr.on('data', chunk => { if (/Booking/.test(String(chunk))) console.error(String(chunk)); if (/EADDRINUSE/.test(String(chunk))) startupState = 'port already in use'; });
    child.on('exit', code => { startupState = 'child exited ' + code; });
    const base = 'http://127.0.0.1:' + appPort;
    let ready = false;
    for (let i = 0; i < 240; i++) {
        try { const r = await fetch(base + '/api/knowledge', { signal: AbortSignal.timeout(800) }); const b = await r.json(); if (b.data?.doctors?.some(d => d.id === 'dr-khurram')) { ready = true; break; } } catch (_) {}
        await pause(250);
    }
    assert.ok(ready, 'Local test backend did not start: ' + startupState);
    browser = await playwright[engine].launch({ executablePath: process.env.NMC_BROWSER_PATH || (engine === 'chromium' && process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined), headless: true, timeout: 25000 });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const navigationStarted = performance.now();
    await page.goto(base + '/patient/index.html');
    await page.locator('#booking select').getByRole('option',{name:'Dr. Khurram Mansoor'}).first().waitFor({state:'attached'});
    timingsMs.patientNavigationToDoctor = Math.round(performance.now()-navigationStarted);
    let date = new Date(Date.now() + 10 * 86400000); while (date.getUTCDay() !== 1) date.setUTCDate(date.getUTCDate() + 1);
    const monday = date.toISOString().slice(0, 10);
    await page.locator('#booking form [name="date"]').fill(monday);
    await page.waitForSelector('#bookingSlots button');
    assert.equal(await page.locator('#bookingSlots button').count(), 30);
    results.push('Real backend availability displays all 30 seven-minute slots');
    await page.locator('[aria-label="Open Nighat AI"]').click();
    async function action(fn) {
        const pending = page.waitForResponse(r => r.url().endsWith('/api/staff/chat/message') && r.request().method() === 'POST');
        pending.catch(() => {}); await fn(); const body = await (await pending).json(); assert.equal(body.success, true);
        await page.waitForFunction(() => !document.querySelector('#sendButton').disabled); return body.data;
    }
    const send = text => action(async () => { await page.locator('#messageInput').fill(text); await page.locator('#messageForm').evaluate(f => f.requestSubmit()); });
    const click = pattern => action(() => page.locator('.wa-options-wrap').last().getByRole('button', { name: pattern }).click());
    let r = await send('Could you tell me when I can see him in the morning?');
    assert.match(r.reply, /Google Gemini/); assert.equal(requests.length, 0);
    await click(/Allow administrative AI/); assert.equal(requests.length, 0);
    r = await send('Could you tell me when I can see him in the morning?');
    assert.equal(requests.length, 1); assert.match(r.reply, /09:00/); assert.match(r.reply, /12:30/);
    assert.equal(r.messages.at(-1).metadata.ai.source, 'gemini');
    r = await send('And what about weekends?');
    assert.equal(requests.at(-1).previousTopic, 'hours'); assert.match(r.reply, /saturday: Closed/);
    results.push('Explicit consent, natural questions and follow-up topic context reach synthetic provider');
    r = await send('براہ کرم ڈاکٹر کے اوقات بتائیں'); assert.match(r.reply, /تصدیق/);
    r = await send('un ki qualification bata dein'); assert.match(r.reply, /tasdeeq shuda/); assert.match(r.reply, /PGR/);
    results.push('English, Urdu and Roman Urdu administrative response plans render in existing chat UI');
    const beforeSafety = requests.length;
    r = await send('Which medicine should I take?'); assert.match(r.reply, /cannot diagnose|Tashkhees/);
    assert.equal(requests.length, beforeSafety);
    results.push('Medical-advice request is blocked locally without external transfer');
    r = await send('Could you arrange a visit with him?'); assert.equal(r.workflowStep, 'AWAITING_NAME');
    const beforeDetails = requests.length;
    await send('Synthetic Browser QA'); await send('03000005555');
    r = await send(monday); assert.equal(r.workflowStep, 'AWAITING_SLOT');
    await click(/^9:00 AM/); assert.equal(await mongoose.connection.collection('appointments').countDocuments({}), 0);
    r = await click(/Confirm Appointment/); assert.equal(r.workflowStep, 'CONFIRMED', r.reply);
    const saved = await mongoose.connection.collection('appointments').findOne({ patientName: 'Synthetic Browser QA' });
    assert.ok(saved); assert.equal(saved.doctorId, 'dr-khurram'); assert.equal(saved.durationMinutes, 7);
    await page.locator('dialog').getByRole('button', { name:'Close' }).click();
    await page.waitForFunction(id => document.querySelector('#appointments').textContent.includes(id), saved.appointmentId);
    assert.equal(requests.length, beforeDetails);
    const transfer = JSON.stringify(requests); assert.ok(!transfer.includes('Synthetic Browser QA')); assert.ok(!transfer.includes('03000005555'));
    results.push('Natural appointment intent hands off to real confirmed MongoDB booking; no booking details sent to provider');
    const own = await (await page.request.get(base + '/api/staff/chat/messages')).json();
    assert.ok(own.data.messages.length > 0);
    assert.equal((await fetch(base + '/api/staff/chat/messages?phone=03000005555')).status, 400);
    assert.equal((await fetch(base + '/api/staff/chat/messages?sessionId=sess_synthetic_other&phone=03000005555')).status, 400);
    const attack = await fetch(base + '/api/staff/chat/messages?sessionId[$ne]=null'); assert.equal(attack.status, 400);
    results.push('Chat history requires private session token; phone-only and object-query recovery are rejected');
    const data = await (await fetch(base + '/api/appointments/slots?date=' + monday + '&doctorId=dr-khurram')).json();
    assert.equal(data.data.slots.length, 29); assert.ok(!data.data.slots.includes('9:00 AM'));
    await page.locator('.chat-close').click();
    await page.locator('#booking form [name="date"]').fill('');
    await page.locator('#booking form [name="date"]').fill(monday);
    await page.locator('#bookingSlots button').first().click();
    await page.locator('#booking form [name="patientName"]').fill('Manual Browser QA');
    await page.locator('#booking form [name="phone"]').fill('03000005556');
    await page.locator('#booking button[type="submit"]').click();
    const access = page.locator('dialog input[name="recovery"]');
    await access.waitFor();
    const savedKey = await access.inputValue();
    assert.match(savedKey,/^[a-f0-9]{64}$/);
    await page.locator('dialog').getByRole('button',{name:'Close'}).click();
    const record = await mongoose.connection.collection('appointments').findOne({patientName:'Manual Browser QA'});
    assert.ok(record);
    const card = page.locator('.dash-appointment').filter({hasText:record.appointmentId});
    await card.waitFor();
    await card.getByRole('button',{name:'View details'}).click();
    await page.locator('dialog').getByRole('button',{name:'Close'}).click();
    await page.getByRole('button',{name:'Profile',exact:true}).click();
    await page.getByRole('button',{name:'Lock records'}).click();
    await page.getByText('Verify access to see your records.').waitFor();
    await page.getByRole('button',{name:'Verify appointment access'}).click();
    await page.locator('[name="appointmentId"]').fill(record.appointmentId);
    await page.locator('[name="accessKey"]').fill(savedKey);
    await page.locator('dialog').getByRole('button',{name:'Verify',exact:true}).click();
    await card.waitFor();
    await page.getByRole('button',{name:'Medical Reports',exact:true}).click();
    await page.getByRole('combobox',{name:'Appointment',exact:true}).selectOption(record.appointmentId);
    await page.locator('input[type="file"]').setInputFiles({
        name:'browser-qa.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7 Synthetic QA report')
    });
    await page.getByRole('button',{name:'Upload report',exact:true}).click();
    await page.getByRole('link',{name:'browser-qa.pdf'}).waitFor();
    await page.getByRole('button',{name:'My Appointments',exact:true}).click();
    const staff = await browser.newPage();
    staff.on('pageerror', error => errors.push(error.message));
    await staff.goto(base+'/admin/login.html');
    await staff.locator('#email').fill('qa-browser');
    await staff.locator('#password').fill(password);
    await staff.locator('#signInButton').click();
    const staffCard = staff.locator('#operationsAppointments article').filter({hasText:record.appointmentId});
    await staffCard.waitFor();
    await staffCard.getByRole('button',{name:'Reschedule'}).click();
    const reschedule = staff.locator('dialog form');
    await reschedule.locator('input').fill(monday);
    await reschedule.locator('select option').filter({hasText:'9:14 AM'}).waitFor({state:'attached'});
    await reschedule.locator('select').selectOption('9:14 AM');
    const reschedulingStarted = performance.now();
    await reschedule.getByRole('button',{name:'Save new date and time'}).click();
    await reschedule.waitFor({state:'detached'});
    await page.waitForFunction(id => [...document.querySelectorAll('.dash-appointment')].some(card => card.textContent.includes(id) && card.textContent.includes('9:14 AM')), record.appointmentId);
    timingsMs.staffRescheduleToPatient = Math.round(performance.now()-reschedulingStarted);
    await card.getByRole('button',{name:'Cancel',exact:true}).click();
    const cancellationStarted = performance.now();
    await page.locator('dialog').getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByRole('button',{name:'Cancelled',exact:true}).click();
    await card.waitFor();
    await staff.waitForFunction(id => [...document.querySelectorAll('#operationsAppointments article')].some(row => row.textContent.includes(id) && row.textContent.includes('cancelled')),record.appointmentId);
    timingsMs.patientCancelToStaff = Math.round(performance.now()-cancellationStarted);
    await page.getByRole('button',{name:'اردو',exact:true}).click();
    assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
    assert.match(await page.locator('h1').textContent(),/مریض/u);
    await page.getByRole('button',{name:'English',exact:true}).click();
    assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
    await page.route('**/api/patient-portal/records',route => route.abort());
    await page.getByRole('button',{name:'Refresh',exact:true}).waitFor({timeout:20000});
    await page.unroute('**/api/patient-portal/records');
    await page.getByRole('button',{name:'Refresh',exact:true}).click();
    await card.waitFor();
    results.push('Browser guest booking, verification, report upload, bidirectional admin synchronization, cancellation, Urdu layout and API recovery');
    const quick = staff.getByRole('heading',{name:'Quick appointment booking'}).locator('..');
    await quick.locator('input[name="date"]').fill(monday);
    await quick.getByRole('button',{name:'9:21 AM',exact:true}).click();
    await quick.locator('[name="patientName"]').fill('Synthetic Staff Booking');
    await quick.locator('[name="phone"]').fill('03000005557');
    await quick.getByRole('button',{name:'Book appointment',exact:true}).click();
    await staff.locator('#operationsAppointments article').filter({hasText:'Synthetic Staff Booking'}).waitFor();
    await staff.goto(base+'/admin/off-days');
    await staff.getByRole('heading',{name:'Off-days',exact:true}).waitFor();
    const offDate = new Date(monday+'T00:00:00Z');
    offDate.setUTCDate(offDate.getUTCDate()+1);
    const offDay = offDate.toISOString().slice(0,10);
    await staff.getByLabel('Date',{exact:true}).fill(offDay);
    await staff.getByLabel('Reason',{exact:true}).fill('Synthetic QA scheduling');
    await staff.getByRole('button',{name:'Save',exact:true}).click();
    await staff.getByRole('cell',{name:'Synthetic QA scheduling'}).waitFor();
    const blocked = await (await fetch(base+'/api/appointments/slots?date='+offDay+'&doctorId=dr-khurram')).json();
    assert.equal(blocked.data.slots.length,0);
    const row = staff.getByRole('row').filter({hasText:'Synthetic QA scheduling'});
    await row.getByRole('button',{name:'Remove'}).click();
    await staff.getByRole('button',{name:'Confirm removal'}).click();
    await row.waitFor({state:'detached'});
    results.push('Staff quick booking and off-day administration update the same MongoDB schedule');
    await staff.goto(base+'/admin/appointments');
    await staff.getByRole('heading',{name:'Appointment operations'}).waitFor();
    await staff.reload();
    await staff.getByRole('heading',{name:'Appointment operations'}).waitFor();
    assert.equal((await fetch(base+'/api/does-not-exist')).status,404);
    assert.equal((await fetch(base+'/api/reports/example/download')).status,401);
    await staff.goto(base+'/admin');
    await staff.getByRole('heading',{name:'Appointment operations'}).waitFor();
    const screenshots = process.env.NMC_BROWSER_SCREENSHOTS || path.join(root,'docs','final-audit','screenshots',engine);
    fs.mkdirSync(screenshots,{recursive:true});
    for (const width of [320,360,390,430,768,1024,1280,1440,1920]) {
        for(const [tab,name] of [[page,'patient'],[staff,'staff']]) {
            await tab.setViewportSize({width,height:1000});
            assert.equal(await tab.evaluate(() => document.documentElement.scrollWidth > innerWidth),false,name+' '+width);
            if(width===390||width===1440) await tab.screenshot({path:path.join(screenshots,name+'-'+width+'.png'),animations:'disabled'});
        }
    }
    assert.deepEqual(errors, []);
    results.push('Production refresh, API isolation and nine responsive widths on both dashboards');
    fs.mkdirSync(path.join(root,'.qa'),{recursive:true});
    const evidence = { engine, timingsMs, passed: results, syntheticProviderRequests: requests.length, liveProviderInference: false, productionPatientWrites: 0 };
    fs.writeFileSync(path.join(root, '.qa/audit-'+engine+'-browser-results.json'), JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify(evidence, null, 2));
}
main().catch(e => { console.error(e.stack); process.exitCode = 1; }).finally(async () => {
    if (browser) await browser.close();
    if (child) { child.kill(); await pause(300); }
    if (mongoose.connection.name === db && db.startsWith('nighat_ai_browser_test_')) {
        const reports = await mongoose.connection.collection('reports').find().toArray();
        for (const report of reports) fs.rmSync(report.storagePath,{force:true});
        await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect(); await new Promise(resolve => transport.close(resolve));
});
