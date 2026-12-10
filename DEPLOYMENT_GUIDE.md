# Deployment guide

## Local development

Use Node.js 22.13 or newer in the 22.x line, npm, and a running MongoDB instance. Run `npm install` at the root. The root postinstall installs both packages from their lockfiles.

Copy `backend/.env.example` to `backend/.env`. Configure `MONGODB_URI` and a stable high-entropy `JWT_SECRET`. Run `npm run dev` to start Express on port 5000 and Vite on port 5005. The Vite proxy follows the backend `PORT`. Use `http://127.0.0.1:5005` for patient operations and `/admin/login` for staff.

Run `npm run create-admin` from a trusted terminal and enter the username, email and hidden password. For reset, activation and role options, see [Staff Account Setup](docs/final-audit/STAFF_ACCOUNT_SETUP_GUIDE.md).

## Production

1. Install with the lockfiles and run `npm run build`.
2. Deliver `frontend/dist`, the backend package and dependencies together. Keep `backend/uploads` on persistent protected storage when using existing filesystem reports.
3. Set `NODE_ENV=production`, the MongoDB URI and a stable high-entropy JWT secret. Set the actual HTTPS frontend origin if applicable. Put Express behind a TLS reverse proxy and forward both UI and API routes to the same host.
4. Run `npm start`. It starts Express and serves the built SPA. Leave external AI and WhatsApp disabled unless authorized and explicitly configured.
5. Confirm liveness at `/api/health`, database readiness at `/api/ready`, patient entry and direct staff route refresh. Test an authorized report using a controlled record before introducing traffic.

The default server bind address is loopback. Set `NMC_HOST` explicitly for a container network or external reverse proxy. Use the source archive as the rollback checkpoint. With `NMC_LEGACY_FRONTEND=true` outside production, Express can serve the original static frontend at its compatibility URLs without reverting MongoDB changes.

