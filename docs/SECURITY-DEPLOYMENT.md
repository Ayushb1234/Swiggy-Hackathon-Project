# CampusLoop — Security and deployment runbook

## 1. Prepare the production API environment

Create `backend/.env` on the deployment machine. Never commit it.

Minimum settings:

```dotenv
NODE_ENV=production
PORT=4000
CLIENT_ORIGIN=https://your-real-domain.example
TRUST_PROXY=1
MONGODB_URI=mongodb+srv://...your-encoded-credentials.../campusloop?retryWrites=true&w=majority
JWT_SECRET=your-long-random-secret
```

Add provider settings only when the corresponding access has been approved:

```dotenv
SWIGGY_MCP_BASE_URL=https://mcp.swiggy.com
SWIGGY_CLIENT_ID=...
SWIGGY_REDIRECT_URI=https://your-real-domain.example/api/swiggy/callback
SWIGGY_TOKEN_ENCRYPTION_KEY=base64-encoded-32-byte-key
OPENAI_API_KEY=...
OPENAI_MODEL=...
ANALYTICS_HMAC_KEY=base64-encoded-32-byte-key
```

Generate independent keys for JWT signing, Swiggy token encryption and analytics HMAC. Do not reuse one key for multiple purposes. Store them in the deployment platform's secret manager where available.

Generate random key examples with Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Use a long random JWT secret for `JWT_SECRET`. The 32-byte base64 key command is appropriate for the Swiggy and analytics encryption/HMAC keys.

## 2. Configure MongoDB Atlas

1. Create a dedicated application database user with only the permissions CampusLoop needs.
2. Configure Atlas network access to allow only the deployment host's outbound IP addresses where practical. Do not use `0.0.0.0/0` as a permanent production setting.
3. Put the Atlas connection URI in `backend/.env` as `MONGODB_URI`.
4. Percent-encode reserved characters in the username/password portion of the URI.
5. Keep automated backups and review the backup retention policy.

## 3. Build and start containers

On the deployment host, copy `.env.production.example` to `.env.production` and adjust the bind/port if required:

```bash
cp .env.production.example .env.production
```

Then:

```bash
docker compose --env-file .env.production -f docker-compose.production.yml config
docker compose --env-file .env.production -f docker-compose.production.yml up --build -d
docker compose --env-file .env.production -f docker-compose.production.yml ps
```

By default the frontend binds to `127.0.0.1:8080`. Put a trusted HTTPS reverse proxy or managed load balancer in front of it. The API is reachable only on the internal Compose network and is not directly published.

## 4. HTTPS, proxy and callback configuration

- Serve the public site over HTTPS only.
- Configure `CLIENT_ORIGIN` to the exact public site origin, without a path or trailing route.
- Configure `SWIGGY_REDIRECT_URI` to the exact callback URL registered with Swiggy. It must match exactly and use HTTPS in production.
- Set `TRUST_PROXY` to the number of trusted proxy hops only after confirming the real network topology. Do not blindly trust arbitrary forwarded headers.
- Enable HSTS at the public TLS-terminating proxy/load balancer after HTTPS is confirmed.
- Add the final HTTPS callback to the Swiggy platform allowlist before enabling live OAuth.

## 5. Operations and health checks

```bash
docker compose --env-file .env.production -f docker-compose.production.yml logs -f api
docker compose --env-file .env.production -f docker-compose.production.yml logs -f web
curl -fsS https://your-real-domain.example/api/health/live
curl -fsS https://your-real-domain.example/api/health/ready
```

The readiness endpoint confirms MongoDB connectivity. Configure the hosting platform to restart unhealthy containers and alert on repeated readiness failures, elevated 5xx responses and rate-limit spikes.

## 6. Before real production users

The code is not production-certified. Complete these release gates:

- Migrate JWT storage from localStorage to Secure, HttpOnly, SameSite cookies and add CSRF protection.
- Add email verification, password recovery, admin MFA and account/session revocation workflows.
- Review user data collection, analytics opt-in/withdrawal, privacy notice, retention and deletion processes with qualified counsel.
- Verify Swiggy partner/platform authorization, provider limits, token revocation and production callback allowlisting.
- Validate OpenAI data handling and model availability for the chosen account/project.
- Add database backups, restore drills, alerting, dependency scanning and vulnerability management.
- Run browser end-to-end tests and an independent security review.

## 7. Rollback

Keep the previous container image/tag and database backup. To roll back an app release, redeploy the previous tested image. Avoid destructive schema changes without a forward/backward-compatible migration plan.
