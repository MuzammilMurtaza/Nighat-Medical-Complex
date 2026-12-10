# Nighat Medical Complex Unified Dashboard

Implementation and verification report for December 10, 2026.

## Delivered

| Workflow | Before | After |
| --- | --- | --- |
| Patient entry | Marketing sections led to booking and a separate chat workflow. | The entry point opens the dashboard. Booking and My Appointments share the same workspace. Reports, clinic information, services and the assistant open in the dashboard. |
| Booking and follow-up | Booking returned a reference, and patients searched separately by appointment number, token or phone. | Manual and assistant bookings use the existing booking service. Successful bookings grant access and refresh the appointment list, statistics and slots. Verified patients can confirm pending appointments, reschedule, cancel, download and print slips. |
| Staff operations | The Overview displayed metrics and recent appointments. Routine changes required opening another module. | The Overview supports live-slot booking, patient search, calendar filters, appointment status changes, rescheduling and issuance of replacement access keys. Advanced management remains in the existing staff modules. |
| Medical reports | Uploads relied on supplied identity details. Static file paths could serve report files. | Verified appointments authorize uploads. The server links new reports to appointment records. Patients can check status and download authorized files. Staff review and downloads remain authenticated. |
| Synchronization | The booking, chat and staff interfaces refreshed independently. | Patients refresh immediately after their actions and poll visible dashboards every 12 seconds. The existing staff overview polling reflects shared records approximately every three seconds. |

The patient layout uses a persistent desktop sidebar and a collapsible mobile menu. It shows a Pakistan Standard Time clock and calculates consultation status from the configured weekly schedule, special hours, breaks and off-days. The dashboard supports English and Urdu navigation, with right-to-left layout in Urdu. The existing assistant retains English, Urdu and Roman Urdu conversations.

## Security

- Manual and assistant bookings use 256-bit, appointment-specific access keys. MongoDB stores a SHA-256 hash. The original key is shown to the patient after booking. It can restore access alongside the appointment reference. The browser does not persist the key in local storage.
- Patient, staff and chat sessions use distinct JWT audiences. The browser holds sessions in HttpOnly, SameSite cookies with Secure enabled in production. Patient access expires after two hours. Staff cookie mutations and patient writes require their respective request headers.
- Appointment ownership is checked on each patient read and write. Phone, reference and queue token alone do not grant access. The conversation engine applies the same appointment scope. Legacy appointments can be recovered when staff verify the patient's identity and issue a new key. Key rotation invalidates previous grants for that appointment.
- Staff API access requires a valid staff account, with an explicitly enabled fallback for local development. The old default JWT secret and permissive staff authentication fallback are removed. The staff lead stream requires authentication.
- Report uploads are rate-limited, size-limited and checked for matching extensions, media types and file signatures. Downloads use authorized endpoints. The old public uploads mount is removed. Request logging omits query strings.
- Appointment creation and rescheduling use the configured schedule, shared booking service and active-slot unique index. The regression tests exercise competing bookings, occupied reschedule targets and idempotent retries.

## Test results

| Command or check | Result |
| --- | --- |
| `node backend/tests/test_patient_portal.js` | Passed five test groups covering guest booking, appointment identification, patient isolation, simultaneous requests, synchronization, status changes, reports, staff recovery and persistence after restart. |
| `node backend/tests/test_khurram_booking.js` | 13 passed. Verified the seven-minute grid, local-time cutoffs, off-days, schedule overrides, concurrency and shared booking behavior. |
| `node backend/tests/test_nighat_knowledge.js` | 11 passed. Verified clinic knowledge, supported languages, assistant booking, handover and database disconnect/reconnect behavior. |
| `node backend/tests/test_ai_integration.js` | 12 passed. Verified consent, data minimization, deterministic booking, signed webhook handling and provider failure recovery with a synthetic local provider. |
| `node backend/tests/test_ai_browser.cjs` | Eight Chrome checks passed. Covered guest and assistant booking, verification, reports, bidirectional staff synchronization, cancellation, Urdu, API failure recovery and layouts at 320, 390, 768 and 1440 pixels. No JavaScript runtime errors were captured. |
| `npm run build --prefix frontend` | Passed. Vite reports that classic scripts are not bundled. The existing copy step places those scripts, including the dashboard script, in the build output. |
| Local smoke check through port 5005 | HTTP 200 for the entry point, patient dashboard, staff login, API health and patient records endpoint. Local MongoDB returned 30 seven-minute slots for a future Monday. |

The older manage-appointment suite and both legacy conversation scripts were also run against an isolated backend. They failed on the previous anonymous appointment API and caller-supplied chat session IDs. The historical lead automation suite stopped at its retired placeholder webhook token. The active suites cover authorized booking, cookie-based chat, lead access and signed webhook behavior. The historical scripts still need migration to the current API contract. No live paid inference or WhatsApp delivery was used during testing.

## Configuration and limitations

- The running local app uses [the patient dashboard](http://127.0.0.1:5005/patient/index.html) and [staff login](http://127.0.0.1:5005/admin/login.html). The frontend proxies to Express on port 5000. The local MongoDB had no knowledge record or appointments. The repository's existing Dr. Khurram Mansoor configuration was loaded there, with Monday–Friday hours from 09:00 to 12:30 and seven-minute slots. No patient appointments were created in that database for QA.
- Set `MONGODB_URI` and a stable, high-entropy `JWT_SECRET` in the backend environment. Set `FRONTEND_URL` to the actual frontend origin if running across origins, and serve production traffic over HTTPS. The local process uses a temporary secret, so restarting with a new secret requires users to re-verify or sign in again.
- Staff access requires a provisioned Admin record with a bcrypt password hash. The local database has no staff account. `NMC_DEV_ADMIN=true` and an explicitly supplied `NMC_DEV_ADMIN_PASSWORD` can enable the local development fallback. Production ignores the fallback.
- Patient verification uses per-appointment keys. Phone OTP requires a verification provider and is not enabled. The browser session retains up to 16 verified appointment grants. Existing report files remain available to authorized staff. A legacy report without a verified appointment link does not appear in patient report history.
- Browser testing covered Chrome viewport sizes. Physical Android and iPhone devices and Safari were not tested. No screenshot attachments accompanied the brief, so the interface follows the provided palette and the existing staff layout.

## Modified files

- Patient interface — `frontend/patient/index.html`, `frontend/patient/dashboard.css`, `frontend/patient/dashboard.js`, `frontend/patient/app.js`, `frontend/patient/premium.js`, `frontend/patient/icons.js`.
- Staff interface — `frontend/admin/admin.html`, `frontend/admin/admin.css`, `frontend/admin/admin.js`, `frontend/admin/login.js`.
- Build and environment — `frontend/vite.config.js`, `backend/.env.example`, `backend/server.js`.
- Models and services — `backend/models/Appointment.js`, `backend/models/Report.js`, `backend/services/bookingService.js`, `backend/services/conversationEngine.js`.
- Route handlers — `backend/controllers/adminController.js`, `backend/controllers/appointmentController.js`, `backend/controllers/dashboardController.js`, `backend/controllers/reportController.js`, `backend/controllers/staffController.js`.
- Middleware and routes — `backend/middleware/authMiddleware.js`, `backend/middleware/patientAccess.js`, `backend/middleware/uploadMiddleware.js`, `backend/middleware/validationMiddleware.js`, `backend/routes/adminRoutes.js`, `backend/routes/appointmentRoutes.js`, `backend/routes/leadRoutes.js`, `backend/routes/patientPortalRoutes.js`, `backend/routes/reportRoutes.js`, `backend/routes/staffRoutes.js`.
- Tests — `backend/tests/test_patient_portal.js`, `backend/tests/test_ai_browser.cjs`.
