# CampusLoop API — Module 2

Express + TypeScript + MongoDB API for student registration, login, onboarding and profile management.

## Setup

```bash
cp .env.example .env
npm install
# set JWT_SECRET and MONGODB_URI in .env first
npm run seed:discovery
npm run dev
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
npm install
# set JWT_SECRET and MONGODB_URI in .env first
npm run seed:discovery
npm run dev
```

Set `MONGODB_URI` to your local MongoDB or MongoDB Atlas connection string and replace `JWT_SECRET` with a long random secret. The API listens on `http://localhost:4000` by default.

## Endpoints

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/users/me` (Bearer token)
- `PATCH /api/users/me/onboarding` (Bearer token)
- `PATCH /api/users/me` (Bearer token)

## Notes

- Passwords are hashed with bcrypt; plaintext passwords are never stored.
- JWT access tokens expire after seven days.
- Auth routes are rate-limited.
- This module does not implement college-email verification, password reset, refresh tokens, or production-grade cookie sessions yet.
- For production, prefer secure HttpOnly cookies or a hardened token strategy, add email verification and password reset, configure HTTPS, rotate secrets, and review privacy/legal requirements.

## Swiggy Integration (Module 4)

Configure `SWIGGY_MCP_BASE_URL`, `SWIGGY_CLIENT_ID`, `SWIGGY_REDIRECT_URI`, and `SWIGGY_TOKEN_ENCRYPTION_KEY` in `backend/.env` after Swiggy onboarding / callback allowlisting. Run `npm run register:swiggy` from this folder to register the OAuth client against the selected Swiggy MCP environment, then copy the printed client ID into `.env`. Swiggy tokens are stored per CampusLoop user and encrypted at rest.

## CampusLoop AI (Module 5)

Optional environment variables:

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6.3-astra
```

When the key is blank, `/api/ai/chat` uses the rule-based demo recommender. When it is set, the server calls the OpenAI Responses API. The key is never sent to the browser and chat content is not stored.

## Campus Intelligence (Module 7)

The `/api/insights` routes require CampusLoop authentication. Set `ANALYTICS_HMAC_KEY` to a separate base64-encoded 32-byte random key before enabling analytics consent. Consent is opt-in; disabling it deletes that user's CampusLoop activity events. The Swiggy contribution consent remains separate, and new / re-synced Swiggy dish-line records receive a one-way `campusKey`.

The overview is scoped to the authenticated account's college and campus. Groups are suppressed below five distinct contributors. It reports contributed dish-line units, filter selections and Local Gems votes as separate signal types—not total orders or sales.

## Module 8 — API hardening

The API validates required environment variables during startup. Configure `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and a comma-separated `CLIENT_ORIGIN` allowlist. Production origins and production Swiggy callback URLs must use HTTPS.

The API applies Helmet headers, explicit CORS allowlisting, JSON body-size limits, rate limits, request IDs, redacted structured request logging, generic error responses, graceful shutdown and health/readiness endpoints. Logs intentionally omit request bodies, query strings, authorization headers and provider payloads.

Run backend checks from the repository root with:

```bash
npm run typecheck:api
npm run test:api
npm run build:api
```

`GET /api/health/live` is process liveness. `GET /api/health/ready` verifies MongoDB readiness and returns 503 when the database is unavailable.
