# Issue resolution log

| Severity | Issue and root cause | Changes | Verification and limitations |
|---|---|---|---|
| P0 | Registry-reported critical backend production advisories | Patched backend dependency lock and audited again | See security report for final scan; no exploit reproduction performed |
| P1 | Staff logout cleared a cookie without invalidating the credential | Admin schema, auth controller and middleware use a persisted session version | Isolated lifecycle test verifies logout, reset and deactivation invalidate old tokens; logout revokes all sessions for that account |
| P1 | Doctor and staff roles had privileged configuration, recovery and deletion access | Administrative role middleware on configuration, replacement-key issuance, lead simulation and destructive lead routes | Lifecycle test verifies staff receives 403 on configuration and recovery |
| P1 | Terminal appointment could reopen through staff status/reschedule paths | Appointment controller, shared booking service and compare-and-set checks | Isolated API regressions guard cancelled appointment confirmation and rescheduling |
| P1 | Lead update accepted fields outside the intended form | Allowlist, fixed update operator and Mongoose validators | Existing lead paths and integration tests rerun; all individual lead edit controls were outside end-to-end coverage |
| P1 | Names and error text entered some service logs | Meta, conversation and follow-up services log event category or error class | Source review; production operator log policy remains required |
| P2 | No DB readiness endpoint or controlled shutdown | Express readiness probe, scheduler cleanup, HTTP draining and DB disconnect | Local liveness/readiness probes and isolated restarts; reverse-proxy orchestration remains unverified |
| P2 | Patient Urdu UI was translated selectively | Central translation resource and shared UI localization | Component tests and browser direction assertions; unmatched backend messages fall back to English |
| P2 | Staff CLI supported only noninteractive account creation | Interactive masked entry, explicit role and lifecycle commands | CLI integration checks use environment-backed synthetic credentials; interactive terminal masking reviewed in source |
| P2 | Project baseline overstated complete device and control coverage | Expanded viewport checks and tracked unverified paths | See parity and compatibility reports |

| P1 | Virtual consultation intake reported success after a database write failed | Persistent-only consultation controller, request validation and route-level limit | Supertest verifies validation and a 503 response when the database is unavailable; full browser consultation creation remains unverified |
