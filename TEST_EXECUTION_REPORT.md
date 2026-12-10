# MERN test execution report

December 10, 2026. The baseline and migrated test runs used synthetic records and isolated local MongoDB databases.

| Check | Baseline | React migration |
| --- | --- | --- |
| Patient and staff API | Five patient portal groups passed independently before edits | Five patient portal groups pass, including persistence after restart and report authorization |
| Browser | Eight baseline Chrome checks passed at four viewport widths | Nine Chrome checks pass, including the two-way staff sync, staff booking, off-day management and production refresh |
| Express API contract | Secured behavior covered by integration tests | Three Supertest cases cover locked endpoints, chat session creation and Meta webhook verification |
| Scheduling and knowledge | Existing implementation retained | 13 scheduling and 11 knowledge checks pass |
| AI provider and WhatsApp contract | Existing implementation retained | 12 integration checks pass with synthetic inference and signed webhook transport |
| React components and lint | Static scripts | Six Vitest/Testing Library checks and ESLint pass |
| Production build | Multiple static entries and copy hooks | Vite emits one page entry, Tailwind CSS and route chunks. Build succeeds. |

Chrome exercised both dashboards at 360, 390, 768, 1024, 1280, 1440 and 1920 pixels. Neither page overflowed horizontally. The suite captured zero application JavaScript exceptions. It deliberately aborted one patient API request and verified recovery. It used a provisioned, isolated staff account and the Express-served production build. Live AI and WhatsApp delivery were excluded.

## Historical tests and replacement coverage

| Historical script | Recorded baseline cause | Current replacement |
| --- | --- | --- |
| `test_manage_appointment_enhancement.js` | Anonymous appointment creation and direct confirmation/cancellation were expected to succeed, together with a retired timetable. | Patient portal suite checks secure booking, scoped ID/token/phone search, status updates, collision handling, timestamps, slot release and retention of appointment ID and token. Chrome exercises the React workflow. |
| `test_lead_automation.js` | The hardcoded retired webhook verification token was rejected. The script also used the old staff fallback and dated fixtures. | HTTP contract checks placeholder rejection and valid challenge/signature verification. AI integration tests verify the signed transport. Patient portal tests verify authenticated manual lead creation, search and stream protection. |
| `test_whatsapp_style_conversation_engine.js` | The client attempted to establish and read chat by caller-provided session IDs and against historical branding. | HTTP contract checks cookie-backed history and rejects unsanctioned session access. Knowledge and AI suites exercise conversation states and provider isolation. Chrome covers patient chat and persisted bookings. |
| `redesign-legacy.cjs` | Duplicate static-era conversation assumptions, including caller-controlled session IDs and legacy route fixtures. | The same contract, knowledge, integration and React browser suites supersede it. |

The originals remain in `docs/legacy/tests`; old interface helpers remain in `docs/legacy/qa`. The current test runner does not execute those archived scripts. The superseding tests retain security assertions and use secure fixtures.

## Screenshots

- [Patient desktop](docs/screenshots/patient-1440.png)
- [Patient mobile](docs/screenshots/patient-390.png)
- [Staff desktop](docs/screenshots/staff-1440.png)
- [Staff mobile](docs/screenshots/staff-390.png)

Screenshot data is synthetic. Physical devices and Safari were outside the executed environment.

