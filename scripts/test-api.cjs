const { spawnSync } = require('node:child_process');
for (const script of ['test_http_contract.js','test_vercel_runtime.js','test_staff_lifecycle.js','test_patient_portal.js','test_khurram_booking.js','test_nighat_knowledge.js','test_ai_integration.js']) {
  const result = spawnSync(process.execPath,['backend/tests/'+script],{stdio:'inherit'});
  if (result.status !== 0) process.exit(result.status ?? 1);
}

