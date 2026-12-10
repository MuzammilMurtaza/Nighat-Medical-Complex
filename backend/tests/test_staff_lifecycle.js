const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { test } = require('node:test');
const mongoose = require('mongoose');
const request = require('supertest');
const exec = promisify(execFile);
process.env.JWT_SECRET = randomBytes(48).toString('hex');
process.env.NODE_ENV = 'test';
const db = 'nighat_staff_test_' + Date.now();
const uri = 'mongodb://127.0.0.1:27017/' + db;
const app = require('../app');

test('provisioning, role boundaries, logout revocation, reset and activation', async () => {
    await mongoose.connect(uri);
    const password = randomBytes(24).toString('hex');
    const replacement = randomBytes(24).toString('hex');
    const cli = (action, username, role = 'admin', supplied = password) =>
        exec(process.execPath,['backend/scripts/provisionStaff.js',action],{env:{
            ...process.env, TEST_MONGODB_URI:uri, NMC_STAFF_USERNAME:username,
            NMC_STAFF_EMAIL:username+'@example.test',NMC_STAFF_ROLE:role,NMC_STAFF_PASSWORD:supplied
        }});
    const login = (username, secret) => request(app).post('/api/auth/login').send({username,password:secret});
    const authorize = result => 'Bearer ' + result.body.data.token;
    try {
        await cli('create','audit-admin');
        await cli('create','audit-staff','staff');
        await assert.rejects(cli('create','audit-admin'));
        const stored = await require('../models/Admin').findOne({username:'audit-admin'});
        assert.ok(stored.password.startsWith('$2'));
        assert.ok(await stored.comparePassword(password));
        const staff = authorize(await login('audit-staff',password).expect(200));
        await request(app).get('/api/auth/me').set('Authorization',staff).expect(200);
        await request(app).put('/api/knowledge/admin').set('Authorization',staff).send({}).expect(403);
        await request(app).post('/api/appointments/example/recovery').set('Authorization',staff).expect(403);
        const token = authorize(await login('audit-admin',password).expect(200));
        await request(app).get('/api/auth/me').set('Authorization',token).expect(200);
        await request(app).post('/api/auth/logout').set('Authorization',token).expect(200);
        await request(app).get('/api/auth/me').set('Authorization',token).expect(401);
        const old = authorize(await login('audit-admin',password).expect(200));
        await cli('reset','audit-admin','admin',replacement);
        await login('audit-admin',password).expect(401);
        await request(app).get('/api/auth/me').set('Authorization',old).expect(401);
        const current = authorize(await login('audit-admin',replacement).expect(200));
        await cli('deactivate','audit-admin');
        await request(app).get('/api/auth/me').set('Authorization',current).expect(401);
        await login('audit-admin',replacement).expect(401);
        await cli('activate','audit-admin');
        await login('audit-admin',replacement).expect(200);
    } finally {
        if (mongoose.connection.name===db) await mongoose.connection.db.dropDatabase();
        await mongoose.disconnect();
    }
});
