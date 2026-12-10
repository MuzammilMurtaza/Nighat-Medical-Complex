# MERN migration plan

The baseline uses multi-entry Vite pages with imperative patient, chat, staff and login scripts. Express supplies the API, Mongoose models and scheduling, booking, report and conversation services. Use one Vite HTML entry with React Router, lazy staff routes and Tailwind utilities. TanStack Query owns server state, React Hook Form and Zod validate input, and cookie audiences continue to distinguish staff, appointment and chat sessions.

| Existing surface | Migration target and API |
| --- | --- |
| Guest booking, date and doctor selection, live slots, confirmation, history, slips, confirm, reschedule, cancel, access recovery | Patient workspace and shared booking controls, using appointment slots and patient portal endpoints |
| Patient stats, clock, language, notifications, verification and profile | Patient shell, scoped records query, clinic status and access dialogs |
| Doctor and clinic information, services, directions, staff enquiry | Patient modules backed by knowledge, treatments and staff handover |
| AI messages, replies, booking and management, staff takeover, uploads, history and retry | React chat drawer using existing staff chat and patient report endpoints |
| Staff login and sign-out | Cookie-backed authentication and route guard |
| Overview, appointment search and actions, calendar and available slots | Staff overview and appointment modules using dashboard and appointment services |
| Patients, doctor profiles, knowledge, hours, clinics, off-days, special schedules and blocked slots | Staff collection and configuration editors using existing API contracts |
| Reports, virtual consultations, emergencies and staff inbox | Staff collections, authenticated downloads and conversation controls |
| Lead search, filters, analytics, manual lead creation, messaging, mode, booking, status, notes, assignment, follow-up, conversion and deletion | Staff lead workspace and detail controls |
| Staff account provisioning | Explicit operator utility for bcrypt-backed Admin documents |

Verify baseline API and Chrome flows first. Keep the original frontend as a rollback checkpoint while building React. Route the existing URLs to the React bundle after testing direct navigation and authorization. Keep API paths outside the SPA fallback. Preserve IDs, records, collections, stored report references and active-slot indexes. Perform no schema reset or reseeding during migration.

Verify with isolated MongoDB, real Express APIs, a provisioned test staff account and synthetic AI transport. Test all seven widths, keyboard navigation, production refresh and legacy contract assumptions before archiving the old UI. Roll back by restoring the previous Vite entry and Express frontend mounting, with no database rollback required.

