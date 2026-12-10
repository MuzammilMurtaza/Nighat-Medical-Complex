const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname,'..');
require('../backend/config/environment');
const env = { ...process.env, NMC_API_ORIGIN: 'http://127.0.0.1:' + (process.env.PORT || 5000) };
const children = [
  spawn(process.execPath,['--watch','server.js'],{cwd:path.join(root,'backend'),env,stdio:'inherit'}),
  spawn(process.execPath,['node_modules/vite/bin/vite.js'],{cwd:path.join(root,'frontend'),env,stdio:'inherit'})
];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) if (child.exitCode === null) child.kill();
}
for (const child of children) {
  child.on('error', error => { console.error(error.message); stop(1); });
  child.on('exit', code => stop(code ?? 1));
}
process.on('SIGINT',()=>stop(0));
process.on('SIGTERM',()=>stop(0));

