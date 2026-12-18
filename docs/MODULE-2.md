# Module 2 — Student Platform

## Scope

This module adds real API-backed student accounts, registration, login, protected routes, onboarding preferences, a personal dashboard and profile editing.

## Architecture

- React context keeps the signed-in user and access token available to the frontend.
- The API issues a seven-day JWT after registration/login.
- MongoDB stores user profile and preference data.
- bcrypt hashes passwords before storage.
- The dashboard filters the illustrative food catalog using the student's stored food preference and budget.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/register` | Public | Create student account |
| `/login` | Public | Sign in |
| `/onboarding` | Signed in | Set food preferences |
| `/dashboard` | Signed in + onboarding | Personal student dashboard |
| `/profile` | Signed in | Edit profile and review preferences |

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register account |
| POST | `/api/auth/login` | Authenticate |
| GET | `/api/users/me` | Read current user |
| PATCH | `/api/users/me/onboarding` | Save food preferences |
| PATCH | `/api/users/me` | Update personal profile |

## Local run

1. Start MongoDB using `docker compose up -d mongo` from the repository root, or use MongoDB Atlas.
2. Copy `backend/.env.example` to `backend/.env` and set a long random `JWT_SECRET`.
3. Copy `.env.example` to `.env` in the repository root.
4. Run `npm install` in the repository root.
5. Run `npm install` inside `backend/`.
6. Start the API using `npm run dev` inside `backend/`.
7. In another terminal, start Vite using `npm run dev` from the repository root.

Frontend: `http://localhost:5173`
API health: `http://localhost:4000/api/health`

## Manual acceptance checks

- Register a new account and confirm it navigates to onboarding.
- Select a food type, budget, one cuisine and at least one meal period.
- Save onboarding and confirm the dashboard shows the user's first name, campus, budget and matching sample food ideas.
- Refresh the page and verify the session is restored.
- Open Profile, update the name/location and verify the updated data persists after refresh.
- Sign out and verify `/dashboard` redirects to `/login`.
- Sign back in and verify the dashboard is accessible.

## Not included in Module 2

College-email verification, password reset, social login, admin authorization UI, partner onboarding, saved restaurants and editing food preferences from profile are later security/product passes.
