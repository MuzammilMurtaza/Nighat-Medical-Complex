# Nighat Medical Complex

A React and Tailwind patient dashboard and a protected staff dashboard, backed by Express and MongoDB. Appointment booking, scheduling and Nighat AI use the existing clinic services.

## Run locally

1. Install Node.js 22.13 or newer and start MongoDB.
2. Copy `backend/.env.example` to `backend/.env`. Set the MongoDB URI and a high-entropy JWT secret.
3. Run `npm install`, then `npm run dev`.

Open [Patient Dashboard](http://127.0.0.1:5005/) or [Staff Login](http://127.0.0.1:5005/admin/login). Staff sign-in requires a provisioned account. See the deployment guide. Active appointment slots come from the approved clinic schedule in MongoDB. The legacy URLs `/patient/index.html`, `/admin/login.html` and `/admin/admin.html` remain supported.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run Express on 5000 and Vite on 5005 |
| `npm run lint` | Check the React source |
| `npm test` | Run React component tests |
| `npm run test:api` | Run secured HTTP and isolated local MongoDB tests |
| `npm run test:e2e` | Build and run the production React app in Chrome |
| `npm run build` | Compile the production frontend |
| `npm start` | Serve the production build from Express |

Playwright Core uses installed Chrome on Windows. Set `NMC_BROWSER_PATH` to a Chromium executable when Chrome is installed elsewhere. API and browser tests require local MongoDB. They create and clean up their own test databases.

## Documentation

- [Deployment and staff provisioning](DEPLOYMENT_GUIDE.md)
- [Migration plan](MERN_MIGRATION_PLAN.md)
- [Migration report](MERN_MIGRATION_REPORT.md)
- [Project architecture](PROJECT_ARCHITECTURE.md)
- [API documentation](API_DOCUMENTATION.md)
- [Security audit](SECURITY_AUDIT_REPORT.md)
- [Test execution and screenshots](TEST_EXECUTION_REPORT.md)

- [Independent post-migration audit](docs/final-audit/COMPLETE_PROJECT_AUDIT_REPORT.md)
- [Production decision and blockers](docs/final-audit/PRODUCTION_READINESS_REPORT.md)
