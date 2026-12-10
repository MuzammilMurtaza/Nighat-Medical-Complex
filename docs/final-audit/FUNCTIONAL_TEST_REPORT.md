# Functional test report

| Verification | Result |
|---|---|
| React component tests | 6 passed, including localized navigation, verification, cancellation, error state and protected entry |
| HTTP contract | 4 passed after adding consultation failure coverage |
| Staff lifecycle and permissions | 1 integrated scenario passed |
| Patient portal | 5 groups passed, including terminal status checks, scoped reports and restart persistence |
| Doctor schedule | 13 checks passed |
| Knowledge and conversation integration | 11 checks passed |
| Synthetic AI integration | 12 checks passed on rerun |
| Chromium | 9 groups passed, including both dashboards at nine viewport widths |
| Lint and production bundle | Passed |
| Playwright WebKit | 9 groups passed at the same nine widths on Windows |
| Playwright Firefox | Host helper was initially missing. Two subsequent headless attempts timed out before browser assertions, including after the helper was installed. |
 
During the baseline and successive paired runs, a restart fixture failed while dependencies were being installed, and the synthetic AI suite hit the 500 ms fixture timeout under concurrent execution. The completed portal rerun passed with the patched runtime. The AI rerun passed after giving ordinary synthetic responses a 2-second window. The explicit timeout and circuit-breaker assertions still use their earlier strict thresholds.

Replacement coverage for the archived appointment script is the scoped portal suite. The archived webhook placeholder behavior is covered by the signed/unsigned Supertest and integration checks. The two archived chat scripts are superseded by cookie-based HTTP tests, the knowledge and AI suites, and browser workflow checks. Individual controls and untested scenarios are identified in the parity matrix.

The production-mode HTTP smoke also verified the SPA response and CSP/HSTS headers, 503 readiness with no database connection, and 401 on an anonymous report download. The running local app returned ready with MongoDB connected.
