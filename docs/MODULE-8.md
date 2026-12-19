# Module 8 — Quality, Security & Deployment

Module 8 adds API security middleware, CORS allowlisting, per-route rate limits, environment validation, request IDs, privacy-conscious request logs, safe error responses, live/readiness health endpoints, graceful shutdown, backend unit tests, GitHub Actions CI, and Docker deployment files.

## Local verification

From the repository root:

```bash
npm install
npm --prefix backend install
npm run verify
```

Create `backend/.env` from `.env.example`, provide a MongoDB connection string, and generate a strong JWT secret. Start MongoDB and the development servers using the root README instructions.

Health endpoints:

- `GET /api/health` — compatibility health response.
- `GET /api/health/live` — process liveness.
- `GET /api/health/ready` — MongoDB readiness; returns HTTP 503 when the database is unavailable.

## Deployment

Use `docs/SECURITY-DEPLOYMENT.md`. The provided Docker Compose setup runs the API and Nginx frontend and expects MongoDB Atlas. Terminate public HTTPS at a trusted reverse proxy or managed load balancer in front of the web container.

## Important security limitation

The inherited Module 2 bearer-token client stores the JWT in browser localStorage. Before using real personal/student data in production, migrate the authentication contract to Secure, HttpOnly, SameSite cookies with CSRF protection and conduct an independent security review. This module does not implement that migration.
