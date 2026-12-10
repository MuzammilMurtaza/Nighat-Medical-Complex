# Project architecture

The application serves one React SPA and one Express API. Vite compiles Tailwind utilities and splits the patient, staff, chat and staff-module bundles. Express serves the hashed build assets and an explicit list of page route patterns. API routes and report authorization run independently of the page fallback.

| Layer | Files and responsibilities |
| --- | --- |
| Application shell | `frontend/src/main.jsx` provides the router, route-level lazy loading, Query Client and top-level error boundary. |
| Shared frontend | `api.js` handles scoped requests and mutation invalidation. `ui.jsx`, `toast.jsx` and `style.css` share accessible controls, tables, dialogs and Tailwind tokens. |
| Patients | `patient.jsx`, `booking.jsx`, `reports.jsx` and `chat.jsx` provide the unified workspace. |
| Staff | `staff.jsx` provides login, navigation and appointment operations. `staffModules.jsx` provides configuration and clinical collections. `leads.jsx` provides lead operations and Recharts analytics. |
| Express | `backend/app.js` assembles middleware, routes and frontend delivery. `server.js` configures startup, database connection and the pre-existing scheduler. |
| Persistence | The existing Mongoose models preserve appointment and patient IDs, booking counters, access-key hashes, reports, knowledge, schedules, staff and lead records. |
| Testing | React Testing Library exercises component contracts. Supertest checks HTTP authorization. Node and Playwright suites verify real MongoDB scheduling and browser workflows against isolated databases. |

TanStack Query refreshes active staff appointment views about every three seconds and patient records every 12 seconds. Successful mutations invalidate affected records, availability and dashboard statistics. The current deployment uses polling. Production traffic is same-origin and serves files through authenticated handlers.

