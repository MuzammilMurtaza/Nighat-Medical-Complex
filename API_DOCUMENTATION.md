# API documentation

JSON endpoints generally return `{success,message,data}`; validation failures include a status and message. `GET /api/health` returns service liveness. Page fallback applies only to React routes. Requests to missing API or report paths retain HTTP errors.

| Access | Endpoints and purpose |
| --- | --- |
| Public | `GET /api/knowledge`, `/api/treatments`, `/api/appointments/slots?date=&doctorId=`, `/api/patient-portal/clinic-status` |
| Patient | `POST /api/patient-portal/bookings`, `/verify`, `/sign-out`; `GET /records`; `PATCH /bookings/:id`; these paths are relative to `/api/patient-portal`. |
| Patient reports | `POST /api/patient-portal/reports` with multipart field `reportFile` and `X-NMC-Appointment`; `GET /api/patient-portal/reports/:reportId` uses appointment ownership. |
| Patient chat | `GET /api/staff/chat/messages`, `POST /api/staff/chat/message`, and `POST /api/staff/handover`. Cookie-backed conversation history survives refresh. |
| Staff authentication | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`. Same-origin frontend uses the HttpOnly cookie. |
| Staff operations | `/api/appointments`, `/api/dashboard/stats`, `/api/patients`, `/api/reports`, `/api/consultations`, `/api/staff/emergency`, `/api/staff/inbox` |
| Staff configuration | `GET/PUT /api/knowledge/admin`, `GET /api/knowledge/ai-status`, and `/api/clinics` schedule resources |
| Lead management | `/api/leads`, `/stats`, `/:id`, `/:id/messages`, `/:id/mode`, `/:id/follow-up`, `/:id/book-appointment`, `/:id/convert`, `/incoming-test` relative to `/api/leads` |
| Meta webhook | `GET /api/leads/webhook` uses a configured challenge token. `POST` verifies the signature of the exact request body. |

Patient writes use `X-NMC-Patient: 1`. Cookie-authenticated staff writes use `X-NMC-Admin: 1`. Booking takes `doctorId`, `patientName`, `phone`, `date`, `time`, optional `notes`, and a patient-generated 64-character hex access key for the patient endpoint. Staff booking does not accept a client-generated access credential. Chat sends its temporary booking key in `X-NMC-Booking-Key`; a matching booking grants patient scope. The patient mutation endpoint now returns the projected updated appointment. Staff recovery issues a replacement key and invalidates old appointment grants.

