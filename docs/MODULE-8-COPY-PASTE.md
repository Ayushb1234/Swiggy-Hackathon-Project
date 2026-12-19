# CampusLoop — Module 8: Quality, Security & Deployment

Apply this module **inside the same CampusLoop GitHub repository** you have been updating for Modules 1–7. Do not create a second repository and do not replace the whole project with a ZIP.

This module hardens the Express API, adds health/readiness endpoints, request IDs and safe request logging, graceful shutdown, automated backend tests, CI checks, Docker images for the API and web app, and a deployment guide for MongoDB Atlas.

> **Important production boundary:** This is an engineering hardening/deployment baseline, not a security audit or a claim of production certification. The current Module 2 authentication flow stores the bearer JWT in browser `localStorage`. That is vulnerable if an XSS bug ever executes in the page. Before real student accounts or sensitive data are used in production, migrate authentication to Secure, HttpOnly, SameSite cookies with CSRF protection, review data-retention/consent terms, and run an independent security review. This module does not silently change the authentication contract used by Modules 2–7.

---

## 0. Commit Module 7 first

```bash
git add .
git commit -m "module 7: campus intelligence completed"
git push
```

## 1. File change manifest

| Action | Exact path |
|---|---|
| **CREATE** | `backend/src/config/security.ts` |
| **CREATE** | `backend/src/config/validateEnv.ts` |
| **CREATE** | `backend/src/middleware/requestLogger.ts` |
| **CREATE** | `backend/src/middleware/errorHandler.ts` |
| **CREATE** | `backend/src/middleware/notFound.ts` |
| **CREATE** | `backend/src/routes/health.ts` |
| **CREATE** | `backend/tests/security.test.ts` |
| **CREATE** | `Dockerfile.api` |
| **CREATE** | `Dockerfile.web` |
| **CREATE** | `nginx.conf` |
| **CREATE** | `.dockerignore` |
| **CREATE** | `docker-compose.production.yml` |
| **CREATE** | `.env.production.example` |
| **CREATE** | `docs/MODULE-8.md` |
| **CREATE** | `docs/SECURITY-DEPLOYMENT.md` |
| **REPLACE** | `backend/src/app.ts` |
| **REPLACE** | `backend/src/server.ts` |
| **REPLACE** | `backend/.env.example` |
| **REPLACE** | `backend/package.json` |
| **REPLACE** | root `package.json` |
| **REPLACE** | `.github/workflows/ci.yml` |
| **APPEND** | root `README.md` — append the provided Module 8 section |
| **APPEND** | `backend/README.md` — append the provided Module 8 section |

No additional frontend source files are required. The web container builds the existing React/Vite frontend with `VITE_API_URL=/api`, then Nginx proxies `/api` to the API container. That keeps browser requests same-origin in the Docker deployment.

---

## 2. CREATE — `backend/src/config/security.ts`

```typescript
export function parseAllowedOrigins(raw: string | undefined): string[] {
  const values = (raw || 'http://localhost:5173')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (values.length === 0) {
    throw new Error('CLIENT_ORIGIN must contain at least one allowed origin.');
  }

  const origins = values.map((value) => {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw new Error(`CLIENT_ORIGIN contains an invalid URL: ${value}`);
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      throw new Error(`CLIENT_ORIGIN entries must be plain http(s) origins without paths: ${value}`);
    }

    return parsed.origin;
  });

  return [...new Set(origins)];
}

export function isAllowedOrigin(origin: string, allowedOrigins: string[]): boolean {
  try {
    const parsed = new URL(origin);
    return parsed.origin === origin && allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

export function isValidBase64Key(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim();
  const decoded = Buffer.from(normalized, 'base64');
  return decoded.length === 32 && decoded.toString('base64') === normalized;
}

export function isStrongJwtSecret(value: string | undefined): boolean {
  if (!value || value.length < 32) return false;
  if (/^(replace|change|your-|development|password|secret)/i.test(value)) return false;
  return true;
}

export function parseTrustProxy(value: string | undefined): false | number {
  if (!value || value === '0' || value.toLowerCase() === 'false') return false;
  if (!/^\d+$/.test(value)) {
    throw new Error('TRUST_PROXY must be 0, false, or a non-negative hop count such as 1.');
  }
  const hops = Number(value);
  if (!Number.isSafeInteger(hops) || hops < 1 || hops > 10) {
    throw new Error('TRUST_PROXY must be between 1 and 10 when enabled.');
  }
  return hops;
}
```

## 3. CREATE — `backend/src/config/validateEnv.ts`

```typescript
import {
  isStrongJwtSecret,
  isValidBase64Key,
  parseAllowedOrigins,
  parseTrustProxy,
} from './security.js';

export function validateEnvironment(env: NodeJS.ProcessEnv = process.env): void {
  const problems: string[] = [];
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  if (!env.MONGODB_URI?.trim()) {
    problems.push('MONGODB_URI is required.');
  }

  if (!isStrongJwtSecret(env.JWT_SECRET)) {
    problems.push('JWT_SECRET must be at least 32 characters and must not be a placeholder. Generate a random secret.');
  }

  let origins: string[] = [];
  try {
    origins = parseAllowedOrigins(env.CLIENT_ORIGIN);
  } catch (error) {
    problems.push(error instanceof Error ? error.message : 'CLIENT_ORIGIN is invalid.');
  }

  if (isProduction && origins.some((origin) => !origin.startsWith('https://'))) {
    problems.push('Every CLIENT_ORIGIN must use HTTPS in production.');
  }

  try {
    parseTrustProxy(env.TRUST_PROXY);
  } catch (error) {
    problems.push(error instanceof Error ? error.message : 'TRUST_PROXY is invalid.');
  }

  if (env.SWIGGY_TOKEN_ENCRYPTION_KEY && !isValidBase64Key(env.SWIGGY_TOKEN_ENCRYPTION_KEY)) {
    problems.push('SWIGGY_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }

  if (env.ANALYTICS_HMAC_KEY && !isValidBase64Key(env.ANALYTICS_HMAC_KEY)) {
    problems.push('ANALYTICS_HMAC_KEY must be a base64-encoded 32-byte key.');
  }

  if (env.SWIGGY_CLIENT_ID) {
    if (!env.SWIGGY_REDIRECT_URI) problems.push('SWIGGY_REDIRECT_URI is required when SWIGGY_CLIENT_ID is configured.');
    if (!isValidBase64Key(env.SWIGGY_TOKEN_ENCRYPTION_KEY)) {
      problems.push('A valid SWIGGY_TOKEN_ENCRYPTION_KEY is required when Swiggy OAuth is configured.');
    }
    if (isProduction && env.SWIGGY_REDIRECT_URI && !env.SWIGGY_REDIRECT_URI.startsWith('https://')) {
      problems.push('SWIGGY_REDIRECT_URI must use HTTPS in production.');
    }
  }

  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push('PORT must be an integer between 1 and 65535.');
  }

  if (problems.length > 0) {
    throw new Error(`CampusLoop configuration is invalid:\n- ${problems.join('\n- ')}`);
  }
}
```

## 4. CREATE — `backend/src/middleware/requestLogger.ts`

The logger deliberately records no request body, query string, authorization header, cookies, email, or Swiggy payload.

```typescript
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestLogger: RequestHandler = (req, res, next) => {
  const requestId = randomUUID();
  const startedAt = Date.now();
  res.setHeader('x-request-id', requestId);

  res.on('finish', () => {
    console.info(JSON.stringify({
      level: 'info',
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
    }));
  });

  next();
};
```

## 5. CREATE — `backend/src/middleware/notFound.ts`

```typescript
import type { RequestHandler } from 'express';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
};
```

## 6. CREATE — `backend/src/middleware/errorHandler.ts`

```typescript
import type { ErrorRequestHandler } from 'express';

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const err = error as { code?: number; status?: number; statusCode?: number; type?: string };
  const requestId = String(res.getHeader('x-request-id') || 'unavailable');

  if (err?.code === 11000) {
    res.status(409).json({ message: 'This record already exists.', requestId });
    return;
  }

  if (err?.type === 'entity.too.large') {
    res.status(413).json({ message: 'Request body is too large.', requestId });
    return;
  }

  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Request body contains invalid JSON.', requestId });
    return;
  }

  const status = Number(err?.status || err?.statusCode || 500);
  if (status >= 400 && status < 500) {
    res.status(status).json({ message: 'The request could not be processed.', requestId });
    return;
  }

  // Keep the server log useful for correlation without logging bodies or upstream credentials.
  console.error(JSON.stringify({
    level: 'error',
    requestId,
    method: req.method,
    path: req.path,
    errorName: error instanceof Error ? error.name : 'UnknownError',
  }));

  res.status(500).json({ message: 'Something went wrong. Please try again.', requestId });
};
```

## 7. CREATE — `backend/src/routes/health.ts`

```typescript
import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'campusloop-api' });
});

router.get('/live', (_req, res) => {
  res.json({ status: 'alive', service: 'campusloop-api' });
});

router.get('/ready', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      res.status(503).json({ status: 'not-ready', checks: { database: 'disconnected' } });
      return;
    }

    await mongoose.connection.db.admin().ping();
    res.json({ status: 'ready', checks: { database: 'ok' } });
  } catch {
    res.status(503).json({ status: 'not-ready', checks: { database: 'unavailable' } });
  }
});

export default router;
```

## 8. REPLACE — `backend/src/app.ts`

This mounts all Module 1–7 API routes. Keep the filenames exactly as shown in your current project.

```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import discoveryRoutes from './routes/discovery.js';
import swiggyRoutes from './routes/swiggy.js';
import aiRoutes from './routes/ai.js';
import gemsRoutes from './routes/gems.js';
import insightsRoutes from './routes/insights.js';
import healthRoutes from './routes/health.js';
import { parseAllowedOrigins, isAllowedOrigin, parseTrustProxy } from './config/security.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

export const app = express();

const allowedOrigins = parseAllowedOrigins(process.env.CLIENT_ORIGIN);
const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);

if (trustProxy !== false) app.set('trust proxy', trustProxy);
app.disable('x-powered-by');

app.use(helmet({
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header include health checks and server-to-server calls.
    if (!origin || isAllowedOrigin(origin, allowedOrigins)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id'],
  credentials: false,
  maxAge: 600,
  optionsSuccessStatus: 204,
}));

app.use(express.json({ limit: '64kb', strict: true }));
app.use(requestLogger);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/health'),
  message: { message: 'Too many API requests. Please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Try again in 15 minutes.' },
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'AI request limit reached. Please try again later.' },
});

app.use('/api/', apiLimiter);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/discovery', discoveryRoutes);
app.use('/api/swiggy', swiggyRoutes);
app.use('/api/ai', aiLimiter, aiRoutes);
app.use('/api/gems', gemsRoutes);
app.use('/api/insights', insightsRoutes);

app.use(notFound);
app.use(errorHandler);
```

## 9. REPLACE — `backend/src/server.ts`

```typescript
import 'dotenv/config';
import mongoose from 'mongoose';
import { app } from './app.js';
import { connectDatabase } from './config/db.js';
import { validateEnvironment } from './config/validateEnv.js';

const port = Number(process.env.PORT || 4000);

try {
  validateEnvironment();
  await connectDatabase();

  const server = app.listen(port, () => {
    console.info(`CampusLoop API listening on port ${port}.`);
  });

  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 45_000;

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`CampusLoop API received ${signal}; shutting down gracefully.`);

    const forceExit = setTimeout(() => {
      console.error('Graceful shutdown timed out.');
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    server.close(async (error) => {
      try {
        await mongoose.disconnect();
        clearTimeout(forceExit);
        if (error) {
          console.error('HTTP server shutdown reported an error.');
          process.exitCode = 1;
        }
      } catch {
        process.exitCode = 1;
      }
    });
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
} catch (error) {
  console.error('CampusLoop API startup failed. Check backend environment and database connectivity.');
  if (process.env.NODE_ENV !== 'production' && error instanceof Error) {
    console.error(error.message);
  }
  process.exit(1);
}
```

## 10. CREATE — `backend/tests/security.test.ts`

These use Node's built-in test runner. They do not contact MongoDB, OpenAI or Swiggy.

```typescript
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedOrigin,
  isStrongJwtSecret,
  isValidBase64Key,
  parseAllowedOrigins,
  parseTrustProxy,
} from '../src/config/security.js';

test('parses a comma-separated origin allowlist and removes duplicates', () => {
  assert.deepEqual(
    parseAllowedOrigins('https://campus.example, http://localhost:5173, https://campus.example/'),
    ['https://campus.example', 'http://localhost:5173'],
  );
});

test('rejects origin entries that contain paths', () => {
  assert.throws(() => parseAllowedOrigins('https://campus.example/app'));
});

test('allows only exact configured origins', () => {
  const allowed = ['https://campus.example'];
  assert.equal(isAllowedOrigin('https://campus.example', allowed), true);
  assert.equal(isAllowedOrigin('https://evil.example', allowed), false);
  assert.equal(isAllowedOrigin('https://campus.example.attacker.test', allowed), false);
  assert.equal(isAllowedOrigin('not-a-url', allowed), false);
});

test('accepts only canonical base64 values that decode to 32 bytes', () => {
  const valid = Buffer.alloc(32, 7).toString('base64');
  assert.equal(isValidBase64Key(valid), true);
  assert.equal(isValidBase64Key('not-a-key'), false);
  assert.equal(isValidBase64Key(undefined), false);
});

test('rejects weak or placeholder JWT secrets', () => {
  assert.equal(isStrongJwtSecret('short-secret'), false);
  assert.equal(isStrongJwtSecret('replace-this-with-a-long-random-secret-value'), false);
  assert.equal(isStrongJwtSecret('a'.repeat(40)), true);
});

test('parses trusted proxy hop count safely', () => {
  assert.equal(parseTrustProxy(undefined), false);
  assert.equal(parseTrustProxy('0'), false);
  assert.equal(parseTrustProxy('1'), 1);
  assert.throws(() => parseTrustProxy('all'));
  assert.throws(() => parseTrustProxy('99'));
});
```

## 11. REPLACE — `backend/package.json`

```json
{
  "name": "campusloop-api",
  "version": "0.2.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/server.js",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "tsx --test tests/*.test.ts",
    "seed:discovery": "tsx src/scripts/seedDiscovery.ts",
    "register:swiggy": "tsx src/scripts/registerSwiggyClient.ts"
  },
  "dependencies": {
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.4.7",
    "express": "^4.21.2",
    "express-rate-limit": "^7.5.0",
    "helmet": "^8.0.0",
    "jsonwebtoken": "^9.0.2",
    "mongoose": "^8.9.5"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.6",
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/jsonwebtoken": "^9.0.7",
    "@types/node": "^22.10.2",
    "tsx": "^4.19.2",
    "typescript": "^5.7.3"
  }
}
```

## 12. REPLACE — `backend/.env.example`

Do not place real secrets in this example file. Generate your own values in the private `backend/.env` file.

```dotenv
NODE_ENV=development
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
TRUST_PROXY=0
MONGODB_URI=mongodb://127.0.0.1:27017/campusloop
JWT_SECRET=GENERATE_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS

# Swiggy delegated OAuth: leave unset until Swiggy onboarding and callback allowlisting are complete.
SWIGGY_MCP_BASE_URL=https://mcp-staging.swiggy.com
SWIGGY_CLIENT_ID=
SWIGGY_REDIRECT_URI=http://localhost:4000/api/swiggy/callback
SWIGGY_TOKEN_ENCRYPTION_KEY=

# Optional AI provider. Leave blank for CampusLoop demo mode.
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6.3-astra

# Optional, separate analytics HMAC key. Must be a base64-encoded 32-byte value when set.
ANALYTICS_HMAC_KEY=
```

## 13. REPLACE — root `package.json`

This keeps the existing React/Vite dependencies and adds a single verification command plus the backend test command.

```json
{
  "name": "campusloop",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc -b && vite build",
    "preview": "vite preview --host 0.0.0.0",
    "typecheck": "tsc -b --pretty false",
    "test": "vitest run",
    "test:api": "npm --prefix backend run test",
    "dev:api": "npm --prefix backend run dev",
    "build:api": "npm --prefix backend run build",
    "typecheck:api": "npm --prefix backend run typecheck",
    "seed:discovery": "npm --prefix backend run seed:discovery",
    "verify": "npm run typecheck && npm test && npm run typecheck:api && npm run test:api && npm run build && npm run build:api"
  },
  "dependencies": {
    "@radix-ui/react-dialog": "^1.1.4",
    "@radix-ui/react-dropdown-menu": "^2.1.4",
    "@radix-ui/react-select": "^2.1.1",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "framer-motion": "^11.15.0",
    "lucide-react": "^0.468.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.1",
    "tailwind-merge": "^2.6.0",
    "recharts": "^2.15.0"
  },
  "devDependencies": {
    "@types/node": "^22.10.2",
    "@types/react": "^18.3.18",
    "@types/react-dom": "^18.3.5",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.3",
    "vite": "^6.0.7",
    "vitest": "^2.1.8"
  }
}
```

## 14. REPLACE — `.github/workflows/ci.yml`

```yaml
name: CampusLoop CI

on:
  push:
    branches: [main, master]
  pull_request:
    branches: [main, master]

permissions:
  contents: read

concurrency:
  group: campusloop-ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    name: Typecheck, tests and production builds
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install frontend dependencies
        run: npm install

      - name: Install backend dependencies
        run: npm --prefix backend install

      - name: Frontend typecheck
        run: npm run typecheck

      - name: Frontend unit tests
        run: npm test

      - name: Backend typecheck
        run: npm run typecheck:api

      - name: Backend unit tests
        run: npm run test:api

      - name: Frontend production build
        run: npm run build

      - name: Backend production build
        run: npm run build:api
```

## 15. CREATE — `Dockerfile.api`

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY backend/package*.json ./
RUN npm install
COPY backend/tsconfig.json ./tsconfig.json
COPY backend/src ./src
RUN npm run build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY backend/package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
```

## 16. CREATE — `Dockerfile.web`

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

## 17. CREATE — `nginx.conf`

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;
    server_tokens off;

    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'" always;

    client_max_body_size 128k;

    location /api/ {
        proxy_pass http://api:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
        proxy_connect_timeout 5s;
        proxy_send_timeout 45s;
        proxy_read_timeout 45s;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

If a future frontend feature loads scripts, images, fonts or API endpoints from a new external host, update the Content-Security-Policy deliberately rather than disabling it wholesale. HSTS should be enabled at the public HTTPS reverse proxy/load balancer that terminates TLS, not at this internal HTTP-only Nginx container.

## 18. CREATE — `.dockerignore`

```dockerignore
.git
.github
**/node_modules
**/dist
**/coverage
**/.env
**/.env.*
!**/.env.example
.env
.env.*
!.env.production.example
*.log
.DS_Store
Thumbs.db
.vscode
.idea
```

## 19. CREATE — `.env.production.example`

This file contains only Compose port/bind settings. API secrets belong in the ignored `backend/.env` file.

```dotenv
WEB_BIND_ADDRESS=127.0.0.1
WEB_PORT=8080
```

## 20. CREATE — `docker-compose.production.yml`

```yaml
services:
  api:
    build:
      context: .
      dockerfile: Dockerfile.api
    env_file:
      - backend/.env
    environment:
      NODE_ENV: production
      PORT: "4000"
    expose:
      - "4000"
    restart: unless-stopped
    healthcheck:
      test:
        - CMD
        - node
        - -e
        - fetch('http://127.0.0.1:4000/api/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))
      interval: 30s
      timeout: 5s
      retries: 5
      start_period: 30s

  web:
    build:
      context: .
      dockerfile: Dockerfile.web
      args:
        VITE_API_URL: /api
    ports:
      - "${WEB_BIND_ADDRESS:-127.0.0.1}:${WEB_PORT:-8080}:80"
    depends_on:
      api:
        condition: service_healthy
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "wget -q -O /dev/null http://127.0.0.1/ || exit 1"]
      interval: 30s
      timeout: 5s
      retries: 5
      start_period: 10s
```

This Compose file expects MongoDB Atlas (or another external MongoDB service). It intentionally does not run a production MongoDB container or publish the API port directly to the internet.

## 21. CREATE — `docs/MODULE-8.md`

```markdown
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
```

## 22. CREATE — `docs/SECURITY-DEPLOYMENT.md`

```markdown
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
```

## 23. APPEND — root `README.md`

Append the following section to the bottom of the existing README; do not replace the whole README.

```markdown
## Module 8 — Quality, Security & Deployment

Module 8 adds API security middleware, an explicit CORS origin allowlist, global/authentication/AI rate limits, environment validation, request IDs, privacy-conscious request logs, safe error responses, live/readiness health endpoints, graceful shutdown, backend unit tests, GitHub Actions CI, and Docker deployment files.

### Verify locally

```bash
npm install
npm --prefix backend install
npm run verify
```

### Health endpoints

- `GET /api/health/live` — process liveness.
- `GET /api/health/ready` — MongoDB readiness.

### Deployment

See `docs/MODULE-8.md` and `docs/SECURITY-DEPLOYMENT.md`. The Docker Compose deployment expects MongoDB Atlas (or another managed MongoDB service) and a trusted HTTPS reverse proxy/load balancer in front of the web container.

**Production warning:** The inherited student authentication client still stores its bearer JWT in browser localStorage. Before processing real personal/student data, migrate to Secure, HttpOnly, SameSite cookies with CSRF protection and complete the security release gates in `docs/SECURITY-DEPLOYMENT.md`. This repository has not received an independent security audit.
```

## 24. APPEND — `backend/README.md`

Append this section to the end of the existing backend README:

```markdown
## Module 8 — API hardening

The API validates required environment variables during startup. Configure `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and a comma-separated `CLIENT_ORIGIN` allowlist. Production origins and production Swiggy callback URLs must use HTTPS.

The API applies Helmet headers, explicit CORS allowlisting, JSON body-size limits, rate limits, request IDs, redacted structured request logging, generic error responses, graceful shutdown and health/readiness endpoints. Logs intentionally omit request bodies, query strings, authorization headers and provider payloads.

Run backend checks with:

```bash
npm run typecheck:api
npm run test:api
npm run build:api
```

`GET /api/health/live` is process liveness. `GET /api/health/ready` verifies MongoDB readiness and returns 503 when the database is unavailable.
```

---

## 25. Local installation and verification

### A. Install dependencies

From the root of your existing CampusLoop repository:

```bash
npm install
npm --prefix backend install
```

### B. Configure backend environment

If you do not already have the file, copy the template:

**PowerShell:**

```powershell
Copy-Item backend/.env.example backend/.env
```

**macOS/Linux:**

```bash
cp backend/.env.example backend/.env
```

Set at minimum:

```dotenv
NODE_ENV=development
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
TRUST_PROXY=0
MONGODB_URI=mongodb://127.0.0.1:27017/campusloop
JWT_SECRET=PASTE_A_RANDOM_SECRET_WITH_AT_LEAST_32_CHARACTERS
```

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

For local development, start MongoDB using the existing development Compose file:

```bash
docker compose up -d mongo
```

### C. Run all checks

```bash
npm run verify
```

This runs frontend typecheck and unit tests, backend typecheck and unit tests, and both production builds.

### D. Start the app

Terminal 1:

```bash
npm run dev:api
```

Terminal 2:

```bash
npm run dev
```

Check:

```bash
curl http://localhost:4000/api/health/live
curl http://localhost:4000/api/health/ready
```

Expected responses include `status: alive` for liveness and `status: ready` for readiness when MongoDB is connected.

---

## 26. Final acceptance checklist

- [ ] Backend environment validation blocks missing/weak secrets.
- [ ] CORS accepts only configured exact origins.
- [ ] Helmet security headers are returned.
- [ ] API, authentication and AI rate limits are active.
- [ ] Oversized and invalid JSON bodies receive safe 4xx responses.
- [ ] Unknown routes return JSON 404.
- [ ] Unhandled errors do not expose stack traces or provider payloads.
- [ ] Response includes an `x-request-id` header.
- [ ] Request logs do not contain request bodies, query strings or authorization headers.
- [ ] Liveness and database readiness endpoints work.
- [ ] SIGINT/SIGTERM shuts down the API and MongoDB connection gracefully.
- [ ] Backend unit tests pass.
- [ ] Frontend and backend production builds pass.
- [ ] GitHub Actions CI passes on push and pull request.
- [ ] Docker images build successfully.
- [ ] Compose deployment can reach the configured MongoDB service.
- [ ] Public HTTPS proxy is configured before production exposure.
- [ ] JWT localStorage limitation is resolved before real personal/student data is used.

After all local checks pass:

```bash
git status
git add .
git commit -m "module 8: quality security and deployment"
git push
```

**Module 8 is the final planned product module.** It establishes a deployment baseline, but real production launch remains conditional on the security release gates above and successful tests with the actual credentials, database and Swiggy account configuration.
