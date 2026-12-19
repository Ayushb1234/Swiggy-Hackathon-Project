# CampusLoop API — Module 2

Express + TypeScript + MongoDB API for student registration, login, onboarding and profile management.

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
npm install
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
