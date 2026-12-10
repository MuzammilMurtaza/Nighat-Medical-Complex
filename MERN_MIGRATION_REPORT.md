# MERN migration report

## Architecture and stack

The previous system used separate vanilla HTML, CSS and JavaScript pages on Vite, with an Express/Mongoose backend. The active frontend is a React SPA with Tailwind tokens and lazy patient, staff and assistant modules. Express serves the production bundle and the same API routes. MongoDB remains the source of appointment availability, patient records, clinic settings and configuration.

| Layer | Verified installed versions |
| --- | --- |
| Runtime | Node.js 22.17.1, npm 10.9.2 |
| Frontend | React/React DOM 19.3.1, Vite 8.3.5, Tailwind CSS 4.3.5, React Router 7.18.7 |
| Frontend services | TanStack Query 5.108.7, React Hook Form 7.93.0, Zod 4.6.7, Lucide React 1.89.0, Recharts 3.11.3 |
| Backend | Express 4.22.2, Mongoose 8.24.2, Helmet 7.2.0, CORS 2.8.6, Express Rate Limit 7.5.1, Multer 2.5.0 |
| QA | Vitest 4.1.12, React Testing Library 16.3.3, Supertest 7.3.2, Playwright Core 1.65.2 |

## Feature inventory

| Surface | React implementation |
| --- | --- |
| Patient workspace | Booking, current slot lookup, verified history, statistics, confirm/reschedule/cancel, appointment details and slips, profile verification, notices, doctor and service views, clinic contact and virtual requests. |
| Patient reports | File selection, validation, progress, report retrieval and status. |
| Assistant | Existing conversation engine, booking, management, administrative questions, quick replies, language selection, handover status, emergency responses, history, retry and report upload. |
| Staff operations | Signed-in overview, quick booking, appointment management, calendar/available slots, scoped report downloads and review, patient directory and virtual consultation status. |
| Staff configuration | Doctor profiles, clinic/weekly hours, knowledge settings, medical services, off-days, special schedules and blocked slots. |
| Staff communications | AI/manual staff inbox, conversation replies, emergency alerts, lead analytics, search, filters, lead creation, simulation, replies, follow-ups, booking, assignment, conversion and deletion. |
| Accounts | Provisioned bcrypt staff login and logout. A separate operator command provisions new staff users. |

## Changes and recovery checkpoint

New application files are under `frontend/src` and `frontend/eslint.config.js`, plus `backend/app.js`, `backend/scripts/provisionStaff.js`, `backend/tests/test_http_contract.js`, `scripts/dev.cjs` and `scripts/test-api.cjs`. Updated build/dependency files include the root and child package manifests and lockfiles, the Vite config, the HTML entry and the environment examples. Backend edits include staff authentication, startup, appointment query validation, patient appointment mutation responses and report upload configuration. The existing API and Playwright suites were updated for the new startup and UI. Migration disclosures and browser screenshots are in the root documentation and `docs/screenshots`.

The old frontend, four superseded failures and prior QA helpers are recoverable in `docs/legacy`. No archived frontend scripts are bundled into the production SPA. Legacy patient and staff HTML addresses still open React routes. MongoDB collection schemas and application record identifiers were preserved. No production records were seeded, repaired, reset or removed.

## Verification and remaining limits

The root test commands cover React rendering, HTTP security, patient/staff synchronization, real booking, AI-assisted booking, appointment changes, schedule management, report authorization and production refresh. See [the test execution report](TEST_EXECUTION_REPORT.md) for current results, exact legacy replacements and the four screenshots.

Staff provisioning is required for the local MongoDB because it has no staff account. The running development session uses a temporary JWT secret. HTTPS production should use a stable secret and a configured staff account. The provider and WhatsApp tests used controlled transports, and the real integrations remain disabled.

Translated patient navigation, booking labels and RTL are included. Some workflow and server messages remain in English. Large lead lists are server-paginated. Other staff lists paginate displayed results after fetching through their existing API contracts. Configuration forms preserve the existing JSON-based editing workflow for knowledge-backed settings. Physical devices and Safari were not tested. Vite reports third-party `use client` directive warnings, and the existing Mongoose lead-message index warning remains. Both build and runtime checks complete.

## Commands

Use `npm install`, `npm run dev`, `npm run lint`, `npm test`, `npm run test:api` and `npm run test:e2e`. Run `npm run build` and `npm start` for the production asset path. Read [the deployment guide](DEPLOYMENT_GUIDE.md) before deploying and [the API documentation](API_DOCUMENTATION.md) for integration details.

