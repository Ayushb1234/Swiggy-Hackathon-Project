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
