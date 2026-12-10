require('../config/environment');
const { createInterface } = require('node:readline/promises');
const { Writable } = require('node:stream');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const { getMongoOptions } = require('../config/environment');
const actions = ['create','reset','activate','deactivate'];
const roles = ['admin','doctor','staff'];

async function main() {
    const action = process.argv[2] || 'create';
    if (!actions.includes(action)) throw new Error('Use create, reset, activate or deactivate.');
    let muted = false;
    const output = new Writable({ write(chunk, _, callback) {
        if (!muted) process.stderr.write(chunk);
        callback();
    } });
    const terminal = process.stdin.isTTY && process.stderr.isTTY;
    const prompts = terminal ? createInterface({ input:process.stdin, output, terminal:true }) : null;
    async function ask(key, question, hidden = false) {
        if (process.env[key] !== undefined) return process.env[key];
        if (!prompts) throw new Error('Set ' + key + ' in the environment or run from an interactive terminal.');
        if (!hidden) return prompts.question(question);
        process.stderr.write(question);
        muted = true;
        try {
            const answer = await prompts.question('');
            if (answer !== await prompts.question('')) throw new Error('The two passwords must match.');
            return answer;
        } finally {
            muted = false;
            process.stderr.write('\n');
        }
    }
    let username, email, role, password;
    try {
        username = (await ask('NMC_STAFF_USERNAME','Username: ')).trim().toLowerCase();
        if (!/^[a-z][a-z0-9_.-]{2,63}$/.test(username)) throw new Error('Use a valid staff username (3–64 characters).');
        if (action === 'create') {
            email = (await ask('NMC_STAFF_EMAIL','Email: ')).trim().toLowerCase();
            if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Use a valid email address.');
            role = process.env.NMC_STAFF_ROLE || 'admin';
            if (!roles.includes(role)) throw new Error('Role must be admin, doctor or staff.');
        }
        if (['create','reset'].includes(action)) {
            password = await ask('NMC_STAFF_PASSWORD','Password (enter twice, input hidden): ',true);
            if (password.length < 14 || Buffer.byteLength(password) > 72) throw new Error('Use a password of at least 14 characters and at most 72 bytes.');
        }
    } finally { prompts?.close(); }

    const {uri,options} = getMongoOptions();
    await mongoose.connect(uri,options);
    if (action === 'create') {
        await Admin.createIndexes();
        if (await Admin.exists({$or:[{username},{email}]})) throw new Error('A staff account already uses that username or email.');
        await Admin.create({username,email,role,password:await bcrypt.hash(password,12)});
    } else {
        const changes = action === 'reset' ? {password:await bcrypt.hash(password,12)} : {active:action==='activate'};
        const result = await Admin.updateOne({username},{$set:changes,$inc:{sessionVersion:1}});
        if (!result.matchedCount) throw new Error('Staff account not found.');
    }
    console.log('Staff operation completed.');
}
main().catch(error => {
    const safe = ['MongoServerError','MongoServerSelectionError','MongooseServerSelectionError'].includes(error.name);
    console.error(safe ? 'Staff operation failed at the database.' : error.message);
    process.exitCode=1;
}).finally(()=>mongoose.disconnect());
