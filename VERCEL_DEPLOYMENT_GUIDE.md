# Deploy Nighat Medical Complex on Vercel

## Deployment status

The repository contains the Vercel configuration and has been exercised locally using synthetic data. A live Vercel project, Atlas credentials, and a paid team were unavailable in this workspace. No domain, cloud database, or public deployment was created. Use an isolated synthetic Preview before asking anyone to enter patient information.

## 1. GitHub

1. Commit the reviewed deployment changes on a branch and push to the existing GitHub repository. Open and merge a pull request into the branch you choose for production, normally main, after the synthetic Preview passes.
2. Keep the repository root as the Vercel root. It contains vercel.json, the root package manifest, api, frontend and backend. Root npm installation installs both nested lockfiles.
3. Keep backend/.env, .vercel, uploads, local MongoDB data and secrets out of Git. Store production values in Vercel Project Settings under Environment Variables.

## 2. Atlas

1. In Atlas create a project and cluster in a region suitable for your data requirements and close to the Vercel Function region. Use a separate database deployment or isolated cluster/project for synthetic Preview. This app uses the database name nighat_medical_complex.
2. Open Security → Database Access and create a database user with readWrite on nighat_medical_complex. Use a separate scoped operator credential for provisioning and migration when possible.
3. Open Security → Network Access and add the approved egress IPs. With Vercel Static IPs, enable the feature on the project, then allowlist the displayed egress addresses. Standard Vercel compute uses dynamic egress. Atlas documents open allowlisting for that integration pattern, which may be suitable for an isolated synthetic Preview after review. Use restricted connectivity for actual clinic data.
4. In the cluster choose Connect → Drivers → Node.js, then copy the Atlas connection URI. URL-encode special characters in database credentials when substituting them.
5. For existing data, back up MongoDB and the separate report directory together. Restore to the target Atlas database using a tested MongoDB Database Tools procedure, preserving IDs and indexes. In particular, check the unique active doctor-slot index and staff usernames. Never use a destructive restore against a database with unbacked-up writes.

Atlas setup references [driver connection](https://www.mongodb.com/docs/atlas/driver-connection/), [Vercel connectivity](https://www.mongodb.com/docs/atlas/reference/partner-integrations/vercel/) and [network security](https://www.mongodb.com/docs/atlas/architecture/current/network-security/).

### Provisioning and historical reports

- From a trusted operator terminal with Atlas connectivity and MONGODB_URI configured, run `npm run create-admin` if the target database needs its first admin. Supply the credentials privately. A local admin exists only in its local database unless its record is migrated.
- If there is no approved schedule in a fresh database, configure the clinic in the staff UI. Run `node backend/scripts/configureKhurram.js` only when you intend to apply the repository's existing approved schedule to the selected database.
- For historical file-backed reports, point NMC_LEGACY_REPORT_DIR to the verified report backup folder. Run `node backend/scripts/migrateReportsToGridFS.js` for an inventory, then `node backend/scripts/migrateReportsToGridFS.js --apply` after checking the inventory. The script copies matching files to GridFS and adds a reference to existing report records. It retains the local path, originals and authorization metadata. Missing or mismatched files are reported as aggregate counts. Re-running skips records already migrated. Reconcile any interruption before deleting backup data.
- Verify a synthetic report download by a patient and by staff, then reconcile historical counts and representative files before cutover.

## 3. Vercel project settings

1. In Vercel, open Add New → Project and import the GitHub repository into the authorized team.
2. Set **Root Directory** to the repository root and **Framework Preset** to Other. In Settings → General set **Node.js Version** to **22.x**.
3. Set Install Command to `npm ci --include=dev`, Build Command to `npm run build`, and Output Directory to `frontend/dist`. These are also checked in through vercel.json. Leave automatic project settings overrides consistent with the file.
4. In Settings → Environment Variables, configure the values below for Production and the separate synthetic Preview. Redeploy after changing runtime variables. Vercel supplies VERCEL automatically. The function entry exports Express and never calls listen. Vercel serves Vite assets statically and rewrites patient/staff deep links to index.html. The API stays under /api on the same host.
5. Deploy the synthetic Preview. After validation, configure the authorized production branch and domain in Settings → Domains. Use the exact HTTPS origin as FRONTEND_URL and redeploy. Review production setup and rollback procedures before promotion.

References [Node runtime](https://vercel.com/docs/functions/runtimes/node-js), [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) and [project configuration](https://vercel.com/docs/project-configuration/vercel-json).

### Environment variables

| Variable | Hosted value |
| --- | --- |
| MONGODB_URI | Atlas Drivers connection URI for this environment |
| JWT_SECRET | Independent random secret of at least 32 characters. Keep stable across releases so valid sessions survive |
| CRON_SECRET | Independent random value of at least 16 characters. Use 32 random bytes or more |
| FRONTEND_URL | Exact approved HTTPS origin, no path or trailing slash. The frontend uses same-origin requests |
| JWT_EXPIRES_IN | Optional staff session lifetime, existing default 7d |
| MAX_UPLOAD_SIZE | Optional total file limit in bytes, default and ceiling 10485760 |
| AI_ENABLED | false |
| AI_PRIVACY_APPROVED | false |
| AI_PAID_SERVICE_CONFIRMED | false |
| WHATSAPP_DELIVERY_ENABLED | false |

Leave AI_API_KEY, META_APP_SECRET, META_ACCESS_TOKEN, META_VERIFY_TOKEN, META_PAGE_ID and WHATSAPP_PHONE_NUMBER_ID unset unless separately authorized. AI_PROVIDER, AI_MODEL, AI_TIMEOUT_MS and AI_MAX_RETRIES retain their disabled-integration defaults. Keep secrets out of VITE_ variables. NMC_REPORT_STORAGE=gridfs can exercise GridFS when self-hosting. Vercel always uses GridFS. NMC_LEGACY_REPORT_DIR is only for the offline migration operator.

## 4. Limits and workflow behavior

- The checked-in cron runs once daily at 00:00 UTC (05:00 Pakistan time) for non-commercial Hobby testing. A one-minute schedule requires a paid plan. Hobby's personal, noncommercial terms make it unsuitable for commercial clinic use. Static IPs, private connectivity, Atlas backup tiers and usage above plan allowances can incur separate charges. Confirm those costs before enabling services. Sources [Hobby](https://vercel.com/docs/plans/hobby), [cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing), [pricing](https://vercel.com/pricing).
- The stable Vercel request/response cap is 4.5 MB. Reports retain their 10 MiB application ceiling. The browser sends files over 4 MiB as authenticated 2 MiB multipart parts. Pending data expires after 30 minutes; an interrupted UI attempt should be restarted. The server assembles and validates the final file before storing it privately in GridFS. Downloads over 4 MiB use bounded, authenticated byte ranges. Direct HTTP consumers should mirror that flow. Watch response sizes for large legacy admin lists. Source [Function limits](https://vercel.com/docs/functions/limitations).
- Every hosted database-dependent request waits for a reused Mongoose connection. Connection pools are per instance. Hosted write limits share MongoDB counters with TTL expiration and fail closed on database errors. The main chat session is persisted in MongoDB and selected by its existing signed cookie. Local fallbacks are not used for hosted chat persistence failures. Hosted leads SSE uses Atlas change streams and reconnects after short invocations; the React staff UI already polls independently.
- Cron hits GET /api/cron/follow-ups with Authorization: Bearer CRON_SECRET. Each run processes up to 25 due items, uses a deterministic message ID and updates only the matching schedule. Overlap and retries do not duplicate the same scheduled message. Existing internal AI follow-up and manual staff reminder semantics remain. The cron does not activate external message delivery. The local standalone server retains its recurring tick and npm run dev remains supported.
- Keep backups and access controls for both GridFS collections plus metadata. File format checking and authorization do not constitute malware scanning. Verify the release controls and infrastructure requirements in docs/final-audit before real patient traffic.

## 5. Verify before promotion

1. Run `npm run build`, `npm run lint`, `npm test`, `npm run test:api`, and `npm run test:e2e` locally with synthetic data.
2. On Preview check /api/health and /api/ready return JSON and 200 when Atlas is connected. Check that /api/patient-portal/records, /api/patient-portal/clinic-status, and /api/appointments/slots?date=YYYY-MM-DD&doctorId=dr-khurram return Express JSON. Use a future weekday for the slots date. /api/auth/me should return a JSON 401 before login and 200 after signing in through /admin/login. Confirm an unknown API path returns a JSON 404. Refresh /patient, /patient/index.html, /admin/login and a protected staff route directly.
3. Use synthetic patient and staff identities. Book and cancel an appointment, confirm slot updates and staff sign-out, and test the local assistant and staff handover.
4. Test report upload and byte-for-byte downloads both below and above 4 MiB. Verify that anonymous and unrelated patient sessions cannot download the report. Inspect the HTTPS staff and patient cookies for Secure, HttpOnly and correct scope. Verify write-rate limits affect the expected client behind edge routing.
5. Confirm a cron request without authorization fails. With synthetic due leads, invoke the secret-protected route twice, verify one message per schedule, and check Production project's Cron job dashboard after promotion. Preview trigger scheduling should not be assumed. Validate private report storage, backup restore and operational controls before switching on real patient usage.

## 6. Rollback

1. In Vercel Deployments roll the production alias back to the previous verified **GridFS-compatible** release. Do not roll back to a disk-only implementation while hosted reports depend on GridFS.
2. Keep Atlas data, the GridFS bucket and the stable JWT secret intact during ordinary application rollback. Confirm readiness, login, scheduled follow-ups and authorized downloads on the restored release.
3. Pause new writes and follow the practiced MongoDB and report recovery procedure if storage itself needs recovery. Use isolated restoration and verify completeness before any production replacement.


## Files changed and local test results

- Vercel/build configuration ? `vercel.json`, `.vercelignore`, `.gitignore`, four single-segment dynamic entrypoints under `api/` (depths 1 through 4), `package.json`, `package-lock.json`.
- Hosted environment and app wiring ? `backend/.env.example`, `backend/app.js`, `backend/config/database.js`, `backend/config/environment.js`.
- Reports ? `backend/models/Report.js`, `backend/controllers/reportController.js`, `backend/services/reportStorage.js`, `backend/middleware/uploadMiddleware.js`, `backend/middleware/reportParts.js`, `backend/middleware/errorHandler.js`, `backend/routes/reportRoutes.js`, `backend/routes/patientPortalRoutes.js`, `backend/scripts/migrateReportsToGridFS.js`, `frontend/src/reports.jsx`, `frontend/src/patient.jsx`, `frontend/src/staffModules.jsx`.
- Follow-ups, synchronization and hosted compatibility ? `backend/middleware/followUpCron.js`, `backend/middleware/clinicRateLimit.js`, `backend/models/AdsLead.js`, `backend/services/leadFollowUpService.js`, `backend/services/conversationEngine.js`, `backend/services/knowledgeService.js`, `backend/controllers/leadController.js`, `backend/controllers/staffController.js`, `backend/controllers/clinicController.js`, `backend/controllers/appointmentController.js`, `backend/routes/adminRoutes.js`, `backend/routes/consultationRoutes.js`, `backend/routes/staffRoutes.js`.
- Verification and documentation ? `backend/tests/test_vercel_runtime.js`, `backend/tests/test_ai_browser.cjs`, `scripts/test-api.cjs`, `VERCEL_DEPLOYMENT_GUIDE.md`.

The local Vite production build, ESLint, six React tests, API suite and nine Chromium integration groups passed. The serverless-mode test uses a separate local MongoDB database. It checks concurrent cold readiness, patient/staff access boundaries, idempotent server part retries, a 5 MiB plus 13 byte report with exact byte reconstruction, rate-limit rejection, and overlapping authenticated cron runs. It does not emulate the Vercel CDN, TLS, account plan, or Atlas change streams. Existing third-party bundler and Mongoose warnings remain. The historical report migration was not run against patient data, and cloud routing, Atlas access controls, scheduled triggers and real deployment remain unverified.
