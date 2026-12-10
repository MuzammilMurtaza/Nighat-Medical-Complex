# Complete project audit

The active build uses React components, Tailwind utilities, lazy route modules and real Express APIs for both dashboards. Express serves the compiled SPA with protected report routes outside its page fallback. The static archive remains available under an explicit development flag and is absent from the production bundle. No iframe or legacy script is required by the React pages.

The audit compared the eight prior reports with the active source, archived markup and scripts, database configuration and current tests. This workspace has no Git metadata, so a Git diff was unavailable. The archived frontend and prior reports supplied the comparison baseline.

The main findings were reusable staff tokens after sign-out, unrestricted administrative writes by ordinary staff, terminal appointment reopening, sensitive fields in operational logs, unvalidated lead updates, production dependency advisories and incomplete localization. See the issue log, test report and deployment decision for verified results and remaining scope.
