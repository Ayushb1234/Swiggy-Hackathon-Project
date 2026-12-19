# CampusLoop — The Food Pulse of Your Campus

CampusLoop is a campus food discovery and community intelligence product. The repository is built module by module.

## Current progress

- **Module 1 — Foundation:** responsive landing page, navigation, food inspiration rail and local demo discovery.
- **Module 2 — Student Platform:** student registration/login, protected routes, onboarding preferences, dashboard and profile.
- **Module 3 — Food Discovery:** trending dishes, restaurant directory, filters, meal periods and restaurant detail pages.
- **Module 4 — Swiggy Integration:** per-student OAuth scaffolding, personal order history dashboard and opt-in contribution flow.
- **Module 5 — AI Food Assistant:** conversational recommendations, demo catalog mode, optional OpenAI mode and authorized live search.
- **Module 6 — Local Gems:** restaurant submissions, community votes/comments and protected moderation workflows.
## Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, React Router.
- Backend: Node.js, Express, TypeScript, MongoDB/Mongoose, bcrypt and JWT.

## Prerequisites

- Node.js 22+
- npm 10+
- Docker Desktop with Compose, or MongoDB Atlas

## Run locally

### 1. Start MongoDB

```bash
docker compose up -d mongo
```

Alternatively, use your own MongoDB Atlas URI.

### 2. Configure the API

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Edit `backend/.env` and set a long random `JWT_SECRET` and your MongoDB URI before registering real accounts.

### 3. Configure and start the frontend

In a second terminal, from the repository root:

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

### 4. Build and type-check

From the repository root:

```bash
npm run typecheck
npm run build
```

From `backend/`:

```bash
npm run typecheck
npm run build
```

## Module 2 user journey

1. Open `/register` and create a student account.
2. Complete `/onboarding` with food type, cuisines, budget, dietary preferences and meal periods.
3. Explore `/dashboard` for preference-matched demo food ideas.
4. Open `/profile` to update your name, college or campus location.
5. Sign out and sign in again to test session persistence.

## Environment files

- Root `.env`: `VITE_API_URL` for the frontend.
- `backend/.env`: `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI`, `JWT_SECRET`.

Never commit `.env` files. Commit `.env.example` files only.

## Security status

Passwords are bcrypt-hashed, protected API routes use signed JWTs and the auth endpoints are rate-limited. This is a development foundation, not a finished production identity system. Email verification, password reset, refresh-token rotation, secure HttpOnly cookie sessions, audit logging and production deployment hardening are not included yet. Do not use real student personal data in a public deployment until these controls and the applicable privacy requirements are reviewed.

## Roadmap

1. Foundation
2. Student platform
3. Food discovery
4. Swiggy integration and personal order history (subject to approved provider access)
5. CampusLoop AI
6. Local Gems
7. Campus intelligence
8. Testing, security and deployment

## Module 4 — Swiggy Integration

Module 4 adds per-student Swiggy Food connection using delegated OAuth 2.1 + PKCE, encrypted token storage, saved-address selection, personal order history, order details, CSV export, and an explicitly opt-in/manual campus-food signal contribution flow.

Live Swiggy access remains gated until Swiggy Builders Club enables the selected environment and allowlists the exact callback URI. See `docs/MODULE-4-COPY-PASTE.md` for complete setup. CampusLoop does not fabricate order history.

## Module 5 — CampusLoop AI Food Assistant

The `/ai` page is protected behind student login. The backend exposes `GET /api/ai/status` and `POST /api/ai/chat`.

- With `OPENAI_API_KEY` configured, the assistant uses the OpenAI Responses API and server-side function calling.
- Without an API key, the assistant uses a clearly labelled deterministic demo mode backed by the seeded CampusLoop food catalog.
- If a student has connected Swiggy and selected a saved address, the assistant can use the documented `search_restaurants` Food MCP tool for live restaurant discovery. Only results with `availabilityStatus: OPEN` are shown as live recommendations.
- AI conversations are not stored in MongoDB. Chat requests are rate-limited and limited to 12 messages, 1,200 characters per message.
- The assistant is discovery-only. It does not edit the Swiggy cart, pay, or place orders.

Add these optional values to `backend/.env`:

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6.3-astra
