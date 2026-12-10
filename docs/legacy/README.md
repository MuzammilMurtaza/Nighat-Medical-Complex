# Archived frontend and QA checkpoint

`frontend/` contains the original imperative patient and staff applications. Those files are excluded from the active Vite build. Express offers a local-only archive flag for rollback testing.

`tests/` retains the four historical failing backend scripts unchanged. `qa/` retains the static-interface browser helpers. Their hardcoded paths, selectors and API assumptions belong to the pre-React application. The current test commands select replacements that exercise the secured API and production React build. See the test execution report for the individual replacement mapping.

