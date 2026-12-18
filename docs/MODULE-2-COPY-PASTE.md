# Module 2 — Copy/Paste Source Guide

> Apply these files to your existing Module 1 repository. For each path, create the folders if needed, then replace/create the file with the complete content below. For `src/styles/globals.css`, append the CSS block at the end of your existing file; do not replace the Module 1 styles.

## File order

1. `package.json`

2. `docker-compose.yml`

3. `.env.example`

4. `backend/package.json`

5. `backend/tsconfig.json`

6. `backend/.env.example`

7. `backend/src/config/db.ts`

8. `backend/src/models/User.ts`

9. `backend/src/types/express.d.ts`

10. `backend/src/middleware/requireAuth.ts`

11. `backend/src/routes/auth.ts`

12. `backend/src/routes/users.ts`

13. `backend/src/app.ts`

14. `backend/src/server.ts`

15. `src/vite-env.d.ts`

16. `src/lib/api.ts`

17. `src/context/AuthContext.tsx`

18. `src/components/auth/ProtectedRoute.tsx`

19. `src/pages/RegisterPage.tsx`

20. `src/pages/LoginPage.tsx`

21. `src/pages/OnboardingPage.tsx`

22. `src/pages/DashboardPage.tsx`

23. `src/pages/ProfilePage.tsx`

24. `src/app/App.tsx`

25. `src/main.tsx`

26. `src/components/Navbar.tsx`


## Complete file contents


### `package.json`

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
    "dev:api": "npm --prefix backend run dev",
    "build:api": "npm --prefix backend run build",
    "typecheck:api": "npm --prefix backend run typecheck"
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
    "tailwind-merge": "^2.6.0"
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


### `docker-compose.yml`

```yaml
services:
  mongo:
    image: mongo:7
    container_name: campusloop-mongo
    restart: unless-stopped
    ports:
      - "27017:27017"
    volumes:
      - campusloop_mongo_data:/data/db

volumes:
  campusloop_mongo_data:
```


### `.env.example`

```bash
# Frontend calls the API at this URL during local development.
VITE_API_URL=http://localhost:4000/api
```


### `backend/package.json`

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
    "typecheck": "tsc -p tsconfig.json --noEmit"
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
    "@types/express": "^5.0.0",
    "@types/jsonwebtoken": "^9.0.7",
    "@types/node": "^22.10.2",
    "tsx": "^4.19.2",
    "typescript": "^5.7.3"
  }
}
```


### `backend/tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "noImplicitAny": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src/**/*.ts", "src/**/*.d.ts"]
}
```


### `backend/.env.example`

```bash
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/campusloop
# Generate a long random value. Do not commit backend/.env.
JWT_SECRET=replace-this-with-a-long-random-secret
```


### `backend/src/config/db.ts`

```ts
import mongoose from 'mongoose';

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is missing from backend/.env');

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('✅ MongoDB connected');
}
```


### `backend/src/models/User.ts`

```ts
import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const preferencesSchema = new Schema(
  {
    foodType: { type: String, enum: ['all', 'vegetarian', 'non-vegetarian'], default: 'all' },
    cuisines: { type: [String], default: [] },
    budgetPerMeal: { type: Number, min: 30, max: 5000, default: 150 },
    dietaryPreferences: { type: [String], default: [] },
    favouriteRestaurants: { type: [String], default: [] },
    preferredMealPeriods: { type: [String], default: [] },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'admin', 'partner'], default: 'student' },
    college: { type: String, required: true, trim: true, maxlength: 120 },
    campusLocation: { type: String, required: true, trim: true, maxlength: 120 },
    studentVerified: { type: Boolean, default: false },
    onboardingCompleted: { type: Boolean, default: false },
    preferences: { type: preferencesSchema, default: () => ({}) },
  },
  { timestamps: true },
);

export type UserDocument = HydratedDocument<InferSchemaType<typeof userSchema>>;

export const User = model('User', userSchema);
```


### `backend/src/types/express.d.ts`

```ts
import type { UserDocument } from '../models/User.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
    }
  }
}

export {};
```


### `backend/src/middleware/requireAuth.ts`

```ts
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

type TokenPayload = { sub: string };

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      res.status(401).json({ message: 'Please sign in to continue.' });
      return;
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET is not configured');

    const payload = jwt.verify(token, secret) as TokenPayload;
    const user = await User.findById(payload.sub);

    if (!user) {
      res.status(401).json({ message: 'Your account could not be found. Please sign in again.' });
      return;
    }

    req.user = user as unknown as Express.Request['user'];
    next();
  } catch {
    res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
}
```


### `backend/src/routes/auth.ts`

```ts
import { Router, type Request, type Response, type NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

const router = Router();

function publicUser(user: any) {
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    college: user.college,
    campusLocation: user.campusLocation,
    studentVerified: user.studentVerified,
    onboardingCompleted: user.onboardingCompleted,
    preferences: user.preferences,
    createdAt: user.createdAt,
  };
}

function makeToken(userId: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured');
  return jwt.sign({ sub: userId }, secret, { expiresIn: '7d' });
}

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next);
  };
}

router.post('/register', asyncRoute(async (req, res) => {
  const { fullName, email, password, college, campusLocation } = req.body ?? {};

  if (typeof fullName !== 'string' || fullName.trim().length < 2) {
    res.status(400).json({ message: 'Enter your full name (at least 2 characters).' }); return;
  }
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim())) {
    res.status(400).json({ message: 'Enter a valid email address.' }); return;
  }
  if (typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ message: 'Password must contain at least 8 characters.' }); return;
  }
  if (typeof college !== 'string' || !college.trim() || typeof campusLocation !== 'string' || !campusLocation.trim()) {
    res.status(400).json({ message: 'Select your college and campus location.' }); return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) { res.status(409).json({ message: 'An account with this email already exists.' }); return; }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    fullName: fullName.trim(),
    email: normalizedEmail,
    passwordHash,
    college: college.trim(),
    campusLocation: campusLocation.trim(),
  });

  res.status(201).json({ token: makeToken(user._id.toString()), user: publicUser(user) });
}));

router.post('/login', asyncRoute(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    res.status(400).json({ message: 'Enter your email and password.' }); return;
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ message: 'Incorrect email or password.' }); return;
  }

  res.json({ token: makeToken(user._id.toString()), user: publicUser(user) });
}));

export { publicUser };
export default router;
```


### `backend/src/routes/users.ts`

```ts
import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { publicUser } from './auth.js';

const router = Router();
router.use(requireAuth);

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => handler(req, res, next).catch(next);
}

const allowedMealPeriods = ['breakfast', 'lunch', 'snacks', 'dinner'];
const allowedFoodTypes = ['all', 'vegetarian', 'non-vegetarian'];

router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/me/onboarding', asyncRoute(async (req, res) => {
  const user = req.user!;
  const { foodType, cuisines, budgetPerMeal, dietaryPreferences, preferredMealPeriods } = req.body ?? {};

  if (!allowedFoodTypes.includes(foodType)) {
    res.status(400).json({ message: 'Choose a valid food preference.' }); return;
  }
  if (!Array.isArray(cuisines) || !Array.isArray(dietaryPreferences) || !Array.isArray(preferredMealPeriods)) {
    res.status(400).json({ message: 'Please complete all preference selections.' }); return;
  }
  if (!Number.isFinite(Number(budgetPerMeal)) || Number(budgetPerMeal) < 30 || Number(budgetPerMeal) > 5000) {
    res.status(400).json({ message: 'Set a meal budget between ₹30 and ₹5,000.' }); return;
  }
  if (preferredMealPeriods.some((period: string) => !allowedMealPeriods.includes(period))) {
    res.status(400).json({ message: 'One of the meal periods is invalid.' }); return;
  }

  user.preferences = {
    foodType,
    cuisines: cuisines.map((value: unknown) => String(value).slice(0, 40)).slice(0, 12),
    budgetPerMeal: Number(budgetPerMeal),
    dietaryPreferences: dietaryPreferences.map((value: unknown) => String(value).slice(0, 40)).slice(0, 12),
    preferredMealPeriods,
    favouriteRestaurants: user.preferences?.favouriteRestaurants ?? [],
  } as typeof user.preferences;
  user.onboardingCompleted = true;
  await user.save();

  res.json({ user: publicUser(user) });
}));

router.patch('/me', asyncRoute(async (req, res) => {
  const user = req.user!;
  const { fullName, college, campusLocation } = req.body ?? {};

  if (fullName !== undefined) {
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 80) {
      res.status(400).json({ message: 'Full name must be between 2 and 80 characters.' }); return;
    }
    user.fullName = fullName.trim();
  }
  if (college !== undefined) {
    if (typeof college !== 'string' || !college.trim() || college.trim().length > 120) {
      res.status(400).json({ message: 'Enter a valid college name.' }); return;
    }
    user.college = college.trim();
  }
  if (campusLocation !== undefined) {
    if (typeof campusLocation !== 'string' || !campusLocation.trim() || campusLocation.trim().length > 120) {
      res.status(400).json({ message: 'Enter a valid campus location.' }); return;
    }
    user.campusLocation = campusLocation.trim();
  }

  await user.save();
  res.json({ user: publicUser(user) });
}));

export default router;
```


### `backend/src/app.ts`

```ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many authentication requests. Try again in 15 minutes.' },
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'CampusLoop API' }));
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', userRoutes);

app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error?.code === 11000) {
    res.status(409).json({ message: 'An account with this email already exists.' }); return;
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});
```


### `backend/src/server.ts`

```ts
import 'dotenv/config';
import { app } from './app.js';
import { connectDatabase } from './config/db.js';

const port = Number(process.env.PORT ?? 4000);

try {
  await connectDatabase();
  app.listen(port, () => console.log(`🚀 CampusLoop API running at http://localhost:${port}`));
} catch (error) {
  console.error('❌ API startup failed:', error);
  process.exit(1);
}
```


### `src/vite-env.d.ts`

```ts
/// <reference types="vite/client" />
```


### `src/lib/api.ts`

```ts
export type StudentPreferences = {
  foodType: 'all' | 'vegetarian' | 'non-vegetarian';
  cuisines: string[];
  budgetPerMeal: number;
  dietaryPreferences: string[];
  favouriteRestaurants: string[];
  preferredMealPeriods: string[];
};

export type StudentUser = {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'admin' | 'partner';
  college: string;
  campusLocation: string;
  studentVerified: boolean;
  onboardingCompleted: boolean;
  preferences: StudentPreferences;
  createdAt?: string;
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export async function apiRequest<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PATCH';
  token?: string | null;
  body?: unknown;
} = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error('Cannot reach CampusLoop API. Check that the backend is running on port 4000.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status}).`);
  return payload as T;
}
```


### `src/context/AuthContext.tsx`

```tsx
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, type StudentPreferences, type StudentUser } from '../lib/api';

type AuthResponse = { token: string; user: StudentUser };
type AuthContextValue = {
  user: StudentUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { fullName: string; email: string; password: string; college: string; campusLocation: string }) => Promise<void>;
  logout: () => void;
  completeOnboarding: (preferences: Omit<StudentPreferences, 'favouriteRestaurants'>) => Promise<void>;
  updateProfile: (data: { fullName: string; college: string; campusLocation: string }) => Promise<void>;
};

const TOKEN_KEY = 'campusloop_access_token';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!token) { setIsLoading(false); return; }
      try {
        const result = await apiRequest<{ user: StudentUser }>('/users/me', { token });
        if (active) setUser(result.user);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void restoreSession();
    return () => { active = false; };
  }, [token, clearSession]);

  const saveSession = (result: AuthResponse) => {
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
  };

  const login = async (email: string, password: string) => {
    const result = await apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } });
    saveSession(result);
  };

  const register = async (data: { fullName: string; email: string; password: string; college: string; campusLocation: string }) => {
    const result = await apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: data });
    saveSession(result);
  };

  const completeOnboarding = async (preferences: Omit<StudentPreferences, 'favouriteRestaurants'>) => {
    if (!token) throw new Error('Please sign in again.');
    const result = await apiRequest<{ user: StudentUser }>('/users/me/onboarding', { method: 'PATCH', token, body: preferences });
    setUser(result.user);
  };

  const updateProfile = async (data: { fullName: string; college: string; campusLocation: string }) => {
    if (!token) throw new Error('Please sign in again.');
    const result = await apiRequest<{ user: StudentUser }>('/users/me', { method: 'PATCH', token, body: data });
    setUser(result.user);
  };

  const value: AuthContextValue = { user, token, isLoading, login, register, logout: clearSession, completeOnboarding, updateProfile };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
```


### `src/components/auth/ProtectedRoute.tsx`

```tsx
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <div className="route-loading">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
```


### `src/pages/RegisterPage.tsx`

```tsx
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, UserRoundPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const colleges = ['C. V. Raman Global University', 'KIIT University', 'IIT Bhubaneswar', 'Other'];

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', college: colleges[0], campusLocation: 'Bhubaneswar, Odisha' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(field: keyof typeof form, value: string) { setForm((current) => ({ ...current, [field]: value })); }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (form.password !== form.confirmPassword) { setError('Passwords do not match.'); return; }
    if (form.password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    setBusy(true);
    try {
      await register({ fullName: form.fullName, email: form.email, password: form.password, college: form.college, campusLocation: form.campusLocation });
      navigate('/onboarding');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create your account.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="auth-page page-container">
      <div className="auth-aside auth-aside-orange">
        <span className="badge badge-light">YOUR CAMPUS. YOUR CRAVINGS.</span>
        <h1>Good food tastes better when it's shared.</h1>
        <p>Join your campus food community. Discover favourites, find hidden gems and help local food spots get noticed.</p>
        <div className="auth-aside-note"><span>✳</span><div><strong>One campus, many cravings.</strong><small>Your food preferences make discovery smarter.</small></div></div>
      </div>
      <div className="auth-card-wrap">
        <div className="auth-card">
          <span className="auth-icon"><UserRoundPlus size={21} /></span>
          <span className="eyebrow">CREATE YOUR ACCOUNT</span>
          <h2>Join CampusLoop</h2>
          <p className="auth-subtitle">Set up your student account to get started.</p>
          {error && <div className="form-alert" role="alert">{error}</div>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field-label">Full name<input required minLength={2} maxLength={80} autoComplete="name" placeholder="Your full name" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} /></label>
            <label className="field-label">College / university<select value={form.college} onChange={(e) => update('college', e.target.value)}>{colleges.map((college) => <option key={college}>{college}</option>)}</select></label>
            <label className="field-label">Campus city / location<input required maxLength={120} placeholder="e.g. Bhubaneswar, Odisha" value={form.campusLocation} onChange={(e) => update('campusLocation', e.target.value)} /></label>
            <label className="field-label">College email<input required type="email" autoComplete="email" placeholder="you@college.edu" value={form.email} onChange={(e) => update('email', e.target.value)} /></label>
            <div className="form-two-col">
              <label className="field-label">Password<input required type="password" minLength={8} autoComplete="new-password" placeholder="Minimum 8 chars" value={form.password} onChange={(e) => update('password', e.target.value)} /></label>
              <label className="field-label">Confirm password<input required type="password" minLength={8} autoComplete="new-password" placeholder="Re-enter" value={form.confirmPassword} onChange={(e) => update('confirmPassword', e.target.value)} /></label>
            </div>
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Creating account…' : <>Create account <ArrowRight size={16} /></>}</button>
          </form>
          <p className="auth-switch">Already part of CampusLoop? <Link to="/login">Sign in</Link></p>
          <p className="auth-legal">By creating an account, you agree to use CampusLoop respectfully. Student verification is not yet enabled in this module.</p>
        </div>
      </div>
    </section>
  );
}
```


### `src/pages/LoginPage.tsx`

```tsx
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      await login(email, password);
      const destination = (location.state as { from?: string } | null)?.from || '/dashboard';
      navigate(destination, { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not sign in.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="auth-page auth-page-login page-container">
      <div className="auth-aside auth-aside-dark">
        <span className="badge badge-light">WELCOME BACK</span>
        <h1>Your next favourite meal is closer than you think.</h1>
        <p>Sign in to see your campus food pulse, saved preferences and discoveries.</p>
        <div className="auth-food-tiles"><span>🥘</span><span>🥟</span><span>🍜</span><span>🥞</span></div>
      </div>
      <div className="auth-card-wrap">
        <div className="auth-card auth-card-compact">
          <span className="auth-icon"><LogIn size={21} /></span>
          <span className="eyebrow">STUDENT SIGN IN</span>
          <h2>Welcome back</h2>
          <p className="auth-subtitle">Enter your account details to continue.</p>
          {error && <div className="form-alert" role="alert">{error}</div>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field-label">Email address<input required type="email" autoComplete="email" placeholder="you@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="field-label">Password<input required type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Signing in…' : <>Sign in <ArrowRight size={16} /></>}</button>
          </form>
          <p className="auth-switch">New to CampusLoop? <Link to="/register">Create an account</Link></p>
          <p className="auth-legal">Forgot your password? Password reset will be added with email verification in a later security pass.</p>
        </div>
      </div>
    </section>
  );
}
```


### `src/pages/OnboardingPage.tsx`

```tsx
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const cuisineOptions = ['South Indian', 'North Indian', 'Street Food', 'Indo-Chinese', 'Italian', 'Biryani', 'Cafe & Bakery', 'Healthy'];
const dietOptions = ['Jain', 'Vegan', 'Gluten-free', 'Dairy-free', 'No onion / garlic'];
const mealOptions = [{ id: 'breakfast', label: 'Breakfast', icon: '☀️' }, { id: 'lunch', label: 'Lunch', icon: '🍱' }, { id: 'snacks', label: 'Evening snacks', icon: '🌤️' }, { id: 'dinner', label: 'Dinner / late night', icon: '🌙' }];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { user, completeOnboarding } = useAuth();
  const [foodType, setFoodType] = useState<'all' | 'vegetarian' | 'non-vegetarian'>(user?.preferences.foodType ?? 'all');
  const [cuisines, setCuisines] = useState<string[]>(user?.preferences.cuisines ?? []);
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>(user?.preferences.dietaryPreferences ?? []);
  const [preferredMealPeriods, setPreferredMealPeriods] = useState<string[]>(user?.preferences.preferredMealPeriods ?? ['lunch', 'dinner']);
  const [budgetPerMeal, setBudgetPerMeal] = useState(user?.preferences.budgetPerMeal ?? 150);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function toggle(list: string[], value: string, setter: (value: string[]) => void) { setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]); }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (preferredMealPeriods.length === 0) { setError('Choose at least one meal period.'); return; }
    setBusy(true);
    try {
      await completeOnboarding({ foodType, cuisines, budgetPerMeal, dietaryPreferences, preferredMealPeriods });
      navigate('/dashboard', { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save your preferences.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="onboarding-page page-container">
      <div className="onboarding-heading"><span className="badge badge-orange">STEP 2 OF 2 · PERSONALISE YOUR FEED</span><h1>Let's get your food vibe.</h1><p>Tell us what you enjoy. CampusLoop will use these preferences to make discovery more relevant.</p></div>
      <form className="onboarding-card" onSubmit={handleSubmit}>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <div className="preference-section"><div><span className="preference-step">01</span><div><h2>What's your food preference?</h2><p>Choose the options you usually eat.</p></div></div><div className="choice-row">{([{ value: 'all', label: 'I eat everything', emoji: '🍽️' }, { value: 'vegetarian', label: 'Vegetarian', emoji: '🥬' }, { value: 'non-vegetarian', label: 'Non-vegetarian', emoji: '🍗' }] as const).map((item) => <button type="button" key={item.value} onClick={() => setFoodType(item.value)} className={`choice-card${foodType === item.value ? ' selected' : ''}`}><span>{item.emoji}</span><strong>{item.label}</strong>{foodType === item.value && <Check size={15} />}</button>)}</div></div>
        <div className="preference-section"><div><span className="preference-step">02</span><div><h2>Which cuisines do you love?</h2><p>Select as many as you like.</p></div></div><div className="chip-select-grid">{cuisineOptions.map((item) => <button type="button" key={item} className={`select-chip${cuisines.includes(item) ? ' selected' : ''}`} onClick={() => toggle(cuisines, item, setCuisines)}>{item}{cuisines.includes(item) && <Check size={13} />}</button>)}</div></div>
        <div className="preference-section"><div><span className="preference-step">03</span><div><h2>Your budget per meal</h2><p>We'll prioritise food ideas around this amount.</p></div></div><div className="budget-control"><strong>₹{budgetPerMeal}</strong><input aria-label="Budget per meal" type="range" min="50" max="500" step="10" value={budgetPerMeal} onChange={(e) => setBudgetPerMeal(Number(e.target.value))} /><div><span>₹50</span><span>₹500+</span></div></div></div>
        <div className="preference-section"><div><span className="preference-step">04</span><div><h2>Any dietary preferences?</h2><p>Optional. Choose what we should keep in mind.</p></div></div><div className="chip-select-grid">{dietOptions.map((item) => <button type="button" key={item} className={`select-chip${dietaryPreferences.includes(item) ? ' selected' : ''}`} onClick={() => toggle(dietaryPreferences, item, setDietaryPreferences)}>{item}{dietaryPreferences.includes(item) && <Check size={13} />}</button>)}</div></div>
        <div className="preference-section"><div><span className="preference-step">05</span><div><h2>When do you usually order?</h2><p>Pick at least one meal period.</p></div></div><div className="meal-choice-grid">{mealOptions.map((item) => <button type="button" key={item.id} className={`meal-choice${preferredMealPeriods.includes(item.id) ? ' selected' : ''}`} onClick={() => toggle(preferredMealPeriods, item.id, setPreferredMealPeriods)}><span>{item.icon}</span><strong>{item.label}</strong>{preferredMealPeriods.includes(item.id) && <Check size={14} />}</button>)}</div></div>
        <div className="onboarding-footer"><span>You can edit these preferences anytime in your profile.</span><button className="button button-primary" disabled={busy}>{busy ? 'Saving preferences…' : <>Save preferences <ArrowRight size={16} /></>}</button></div>
      </form>
    </section>
  );
}
```


### `src/pages/DashboardPage.tsx`

```tsx
import { ArrowRight, Bookmark, Flame, MapPin, Sparkles, Utensils } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { DishCard } from '../components/DishCard';
import { SectionHeading } from '../components/SectionHeading';
import { useAuth } from '../context/AuthContext';
import { dishes, mealPeriods } from '../data/food';

export function DashboardPage() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!user.onboardingCompleted) return <Navigate to="/onboarding" replace />;

  const matchedDishes = dishes.filter((dish) => {
    const typeMatches = user.preferences.foodType === 'all' || (user.preferences.foodType === 'vegetarian' ? dish.vegetarian : !dish.vegetarian);
    const budgetMatches = dish.price <= user.preferences.budgetPerMeal;
    return typeMatches && budgetMatches;
  }).slice(0, 4);
  const recommendations = matchedDishes.length ? matchedDishes : dishes.filter((dish) => dish.vegetarian).slice(0, 4);

  return (
    <div className="student-dashboard page-container">
      <section className="dashboard-welcome">
        <div><span className="badge badge-green"><span className="live-dot" /> YOUR CAMPUS SPACE</span><h1>Hey, {user.fullName.split(' ')[0]} <span>👋</span></h1><p>Ready to discover what your campus is craving?</p><div className="dashboard-location"><MapPin size={14} />{user.college} · {user.campusLocation}</div></div>
        <Link to="/profile" className="dashboard-avatar" aria-label="Open profile">{user.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</Link>
      </section>

      <section className="dashboard-pulse-grid">
        <article className="pulse-card pulse-card-featured"><div className="pulse-card-top"><span className="pulse-icon"><Flame size={19} /></span><span className="badge badge-light">DEMO PREVIEW</span></div><span className="pulse-label">TODAY'S FOOD PULSE</span><h2>Your campus food story starts here.</h2><p>As students explore and contribute activity, real campus trends will appear here. No sample order counts are presented as real data.</p><Link to="/trending">Explore food discovery <ArrowRight size={15} /></Link></article>
        <article className="pulse-card"><span className="pulse-icon pulse-icon-cream"><Bookmark size={18} /></span><span className="pulse-label">YOUR FOOD BUDGET</span><strong className="pulse-number">₹{user.preferences.budgetPerMeal}</strong><p>Preferred budget per meal</p><Link to="/profile">Edit preferences <ArrowRight size={14} /></Link></article>
        <article className="pulse-card"><span className="pulse-icon pulse-icon-green"><Utensils size={18} /></span><span className="pulse-label">FOOD PREFERENCE</span><strong className="pulse-text-value">{user.preferences.foodType === 'all' ? 'Everything' : user.preferences.foodType === 'vegetarian' ? 'Vegetarian' : 'Non-vegetarian'}</strong><p>{user.preferences.cuisines.length ? user.preferences.cuisines.slice(0, 2).join(' · ') : 'Add favourite cuisines'}</p><Link to="/profile">Update profile <ArrowRight size={14} /></Link></article>
      </section>

      <section className="dashboard-section"><SectionHeading eyebrow="PICKS FOR YOUR TASTE" title="A few ideas to get you started" description="Illustrative food suggestions matched to your preferences—not live restaurant availability." action={<Link to="/trending" className="text-link">Explore all <ArrowRight size={15} /></Link>} /><div className="dish-grid dashboard-dish-grid">{recommendations.map((dish, index) => <DishCard key={dish.id} dish={dish} index={index} />)}</div></section>

      <section className="dashboard-section"><SectionHeading eyebrow="YOUR CAMPUS RHYTHM" title="Cravings by time" description="Jump into the meal moments you selected during onboarding." /><div className="meal-grid">{mealPeriods.filter((meal) => user.preferences.preferredMealPeriods.includes(meal.id)).map((meal) => <Link to="/trending" key={meal.id} className="meal-card"><div className="meal-card-top"><span className="meal-emoji">{meal.emoji}</span><span className="meal-time">{meal.time}</span></div><div className="meal-card-title">{meal.name}</div><div className="meal-card-description">{meal.description}</div><span className="meal-card-link">Explore ideas <ArrowRight size={13} /></span></Link>)}</div></section>

      <section className="dashboard-ai-banner"><span><Sparkles size={20} /></span><div><strong>Need help deciding what to eat?</strong><p>CampusLoop AI will help you find food ideas around your budget and preferences.</p></div><Link to="/ai" className="button button-white">Meet CampusLoop AI <ArrowRight size={15} /></Link></section>
    </div>
  );
}
```


### `src/pages/ProfilePage.tsx`

```tsx
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, Save, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [college, setCollege] = useState(user?.college ?? '');
  const [campusLocation, setCampusLocation] = useState(user?.campusLocation ?? '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName); setCollege(user.college); setCampusLocation(user.campusLocation);
  }, [user]);

  if (!user) return <Navigate to="/login" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setError(''); setBusy(true);
    try { await updateProfile({ fullName, college, campusLocation }); setMessage('Profile updated successfully.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update profile.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="profile-page page-container">
      <div className="profile-heading"><span className="eyebrow">YOUR CAMPUSLOOP ACCOUNT</span><h1>Profile & settings</h1><p>Manage your account information and review your food preferences.</p></div>
      <div className="profile-layout">
        <aside className="profile-summary"><span className="profile-large-avatar">{user.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><h2>{user.fullName}</h2><p>{user.email}</p><span className="badge badge-green"><Check size={12} /> Account active</span><div className="profile-summary-divider"/><div><small>COLLEGE</small><strong>{user.college}</strong></div><div><small>CAMPUS</small><strong>{user.campusLocation}</strong></div><div><small>STUDENT VERIFICATION</small><strong>{user.studentVerified ? 'Verified' : 'Not verified yet'}</strong></div></aside>
        <div className="profile-form-card"><div className="profile-form-title"><span className="auth-icon"><UserRound size={19} /></span><div><h2>Personal information</h2><p>Update how your details appear across CampusLoop.</p></div></div>
          {message && <div className="form-success" role="status">{message}</div>}{error && <div className="form-alert" role="alert">{error}</div>}
          <form className="form-stack" onSubmit={handleSubmit}><label className="field-label">Full name<input required minLength={2} maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label><label className="field-label">Email address<input value={user.email} disabled /></label><label className="field-label">College / university<input required maxLength={120} value={college} onChange={(e) => setCollege(e.target.value)} /></label><label className="field-label">Campus city / location<input required maxLength={120} value={campusLocation} onChange={(e) => setCampusLocation(e.target.value)} /></label><div className="profile-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : <><Save size={15} /> Save changes</>}</button><button type="button" className="button button-outline" onClick={() => navigate('/dashboard')}>Back to dashboard</button></div></form>
          <div className="profile-preferences"><div><strong>Your food preferences</strong><span>Set during onboarding</span></div><p>{user.preferences.foodType} · ₹{user.preferences.budgetPerMeal} per meal</p><p>{user.preferences.cuisines.length ? user.preferences.cuisines.join(', ') : 'No cuisines selected yet.'}</p><span className="profile-note">Preference editing will get a dedicated screen in a later iteration. You can currently review your saved choices here.</span></div>
        </div>
      </div>
    </section>
  );
}
```


### `src/app/App.tsx`

```tsx
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { HomePage } from '../pages/HomePage';
import { ComingSoonPage } from '../pages/ComingSoonPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ProfilePage } from '../pages/ProfilePage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="trending" element={<ComingSoonPage moduleName="Module 3 — Food Discovery" />} />
          <Route path="ai" element={<ComingSoonPage moduleName="Module 5 — CampusLoop AI" />} />
          <Route path="gems" element={<ComingSoonPage moduleName="Module 6 — Local Gems" />} />
          <Route path="insights" element={<ComingSoonPage moduleName="Module 7 — Campus Intelligence" />} />
          <Route path="integrations/swiggy" element={<ComingSoonPage moduleName="Module 4 — Swiggy Integration" />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```


### `src/main.tsx`

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import { AuthProvider } from './context/AuthContext';
import './styles/globals.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>,
);
```


### `src/components/Navbar.tsx`

```tsx
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BarChart3, ChevronDown, Compass, Flame, Gem, Menu, Sparkles, Utensils, X, UserRound } from 'lucide-react';
import { Brand } from './Brand';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Discover', icon: Compass, end: true },
  { to: '/trending', label: 'Trending', icon: Flame },
  { to: '/ai', label: 'AI Food Assistant', icon: Sparkles },
  { to: '/gems', label: 'Local Gems', icon: Gem },
  { to: '/insights', label: 'Campus Insights', icon: BarChart3 },
];
const campuses = ['Choose your campus', 'CampusLoop Demo University', 'C. V. Raman Global University', 'KIIT University', 'IIT Bhubaneswar'];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [campus, setCampus] = useState(campuses[1]);
  const location = useLocation();
  const { user, logout } = useAuth();

  useEffect(() => {
    const stored = window.localStorage.getItem('campusloop_campus');
    if (stored && campuses.includes(stored)) setCampus(stored);
  }, []);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  function updateCampus(value: string) { setCampus(value); window.localStorage.setItem('campusloop_campus', value); }

  return (
    <header className="topbar">
      <div className="topbar-inner page-container">
        <div className="topbar-left"><Brand /><label className="campus-picker"><span className="campus-pin" aria-hidden="true" /><span className="campus-picker-copy"><span className="campus-picker-label">Your campus</span><select aria-label="Select your campus" value={campus} onChange={(event) => updateCampus(event.target.value)}>{campuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></span><ChevronDown size={14} className="campus-chevron" /></label></div>
        <nav className="desktop-nav" aria-label="Main navigation">{navItems.map(({ to, label, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>{label}</NavLink>)}</nav>
        <div className="topbar-actions"><Link to="/integrations/swiggy" className="swiggy-connect"><span className="swiggy-dot" />Connect Swiggy</Link>{user ? <><Link to="/dashboard" className="login-link">Dashboard</Link><Link to="/profile" className="profile-nav-link"><span className="nav-avatar">{user.fullName.slice(0, 1).toUpperCase()}</span>Account</Link><button className="nav-logout" onClick={logout}>Sign out</button></> : <><Link to="/login" className="login-link">Sign in</Link><Link to="/register" className="button button-small button-primary">Get started</Link></>}</div>
        <button className="mobile-menu-button" aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      {mobileOpen && <div className="mobile-menu page-container"><div className="mobile-campus-row"><span className="campus-pin" /><select aria-label="Select your campus" value={campus} onChange={(e) => updateCampus(e.target.value)}>{campuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></div><nav aria-label="Mobile navigation">{navItems.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}><Icon size={18} />{label}</NavLink>)}</nav><div className="mobile-menu-actions">{user ? <><Link to="/dashboard" className="button button-outline"><UserRound size={16} />Dashboard</Link><button className="button button-primary" onClick={logout}>Sign out</button></> : <><Link to="/integrations/swiggy" className="button button-outline"><Utensils size={16} />Connect Swiggy</Link><Link to="/register" className="button button-primary">Create your account</Link></>}</div></div>}
    </header>
  );
}
```


### `src/styles/globals.css` — append this block

```css
/* MODULE 2 — Student platform */
.route-loading { display: grid; min-height: 55vh; place-items: center; color: var(--muted); font-size: 13px; }
.auth-page { display: grid; grid-template-columns: .9fr 1.1fr; align-items: stretch; gap: 48px; min-height: 670px; padding-block: 54px 72px; }
.auth-aside { position: relative; display: flex; min-height: 600px; flex-direction: column; justify-content: center; overflow: hidden; padding: 48px; border-radius: 24px; color: #fff; }
.auth-aside-orange { background: radial-gradient(circle at 85% 12%, rgba(255,255,255,.23), transparent 29%), linear-gradient(145deg, #ff713b, #e94c14 72%); }
.auth-aside-dark { background: radial-gradient(circle at 80% 10%, rgba(255,255,255,.12), transparent 25%), linear-gradient(145deg, #302d2a, #171615); }
.auth-aside h1 { max-width: 440px; margin: 25px 0 15px; font: 800 clamp(36px, 4vw, 53px)/1.08 'Manrope', sans-serif; letter-spacing: -2.5px; }
.auth-aside > p { max-width: 390px; color: rgba(255,255,255,.79); font-size: 13px; line-height: 1.85; }
.auth-aside-note { display: flex; align-items: center; gap: 13px; margin-top: 46px; padding: 16px; border: 1px solid rgba(255,255,255,.2); border-radius: 14px; background: rgba(255,255,255,.1); backdrop-filter: blur(10px); }
.auth-aside-note > span { display: grid; width: 39px; height: 39px; place-items: center; border-radius: 12px; color: var(--orange); background: #fff; font-size: 23px; }
.auth-aside-note div { display: grid; gap: 4px; }
.auth-aside-note strong { font: 750 12px 'Manrope', sans-serif; }
.auth-aside-note small { color: rgba(255,255,255,.72); font-size: 10px; }
.auth-food-tiles { display: flex; gap: 12px; margin-top: 50px; }
.auth-food-tiles span { display: grid; width: 62px; height: 62px; place-items: center; border: 1px solid rgba(255,255,255,.16); border-radius: 18px; background: rgba(255,255,255,.09); font-size: 29px; transform: rotate(-5deg); }
.auth-food-tiles span:nth-child(even) { transform: rotate(5deg) translateY(9px); }
.auth-card-wrap { display: grid; place-items: center; }
.auth-card { width: min(100%, 520px); padding: 38px; border: 1px solid #eee8e2; border-radius: 22px; background: #fff; box-shadow: 0 18px 55px rgba(45,35,25,.055); }
.auth-card-compact { max-width: 470px; }
.auth-icon { display: grid; width: 43px; height: 43px; place-items: center; margin-bottom: 20px; border-radius: 13px; color: var(--orange); background: #fff0e7; }
.auth-card h2 { margin: 9px 0 7px; color: var(--ink); font: 800 28px 'Manrope', sans-serif; letter-spacing: -1px; }
.auth-subtitle { margin: 0 0 23px; color: var(--muted); font-size: 12px; line-height: 1.65; }
.form-stack { display: grid; gap: 15px; }
.field-label { display: grid; gap: 7px; color: #55565e; font-size: 10px; font-weight: 750; }
.field-label input, .field-label select { width: 100%; min-height: 44px; padding: 0 13px; border: 1px solid #e9e5e1; border-radius: 10px; outline: none; color: #303137; background: #fff; font-size: 11px; font-weight: 500; transition: border-color .18s, box-shadow .18s; }
.field-label input:focus, .field-label select:focus { border-color: #ffad8a; box-shadow: 0 0 0 3px rgba(255,90,31,.09); }
.field-label input:disabled { color: #999; background: #f7f6f5; cursor: not-allowed; }
.form-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.auth-submit { width: 100%; margin-top: 4px; }
.auth-submit:disabled { opacity: .65; cursor: wait; }
.auth-switch { margin: 19px 0 0; color: #777982; font-size: 11px; text-align: center; }
.auth-switch a { color: var(--orange); font-weight: 800; }
.auth-legal { margin: 15px 0 0; color: #a0a0a6; font-size: 9px; line-height: 1.65; text-align: center; }
.form-alert, .form-success { margin-bottom: 16px; padding: 11px 13px; border-radius: 10px; font-size: 11px; line-height: 1.5; }
.form-alert { border: 1px solid #f4caca; color: #9d3232; background: #fff4f3; }
.form-success { border: 1px solid #ccebd9; color: #24754b; background: #f0fbf4; }
.onboarding-page { padding-block: 57px 78px; }
.onboarding-heading { max-width: 700px; margin: 0 auto 27px; text-align: center; }
.onboarding-heading h1, .profile-heading h1 { margin: 13px 0 9px; font: 800 clamp(34px, 4vw, 46px)/1.1 'Manrope', sans-serif; letter-spacing: -2px; }
.onboarding-heading p, .profile-heading p { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.75; }
.onboarding-card { width: min(100%, 850px); margin-inline: auto; padding: 32px 38px; border: 1px solid #eee8e2; border-radius: 20px; background: #fff; box-shadow: 0 18px 50px rgba(32,24,18,.045); }
.preference-section { display: grid; grid-template-columns: 1fr 1.15fr; gap: 22px; padding-block: 24px; border-bottom: 1px solid #f0ece8; }
.preference-section:first-of-type { padding-top: 4px; }
.preference-section > div:first-child { display: flex; align-items: flex-start; gap: 12px; }
.preference-step { display: grid; width: 28px; height: 28px; flex: 0 0 auto; place-items: center; border-radius: 9px; color: #d95220; background: #fff0e7; font-size: 10px; font-weight: 850; }
.preference-section h2 { margin: 1px 0 5px; font: 800 14px 'Manrope', sans-serif; }
.preference-section p { margin: 0; color: #92939a; font-size: 10px; line-height: 1.6; }
.choice-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.choice-card { position: relative; display: grid; justify-items: center; gap: 8px; min-height: 92px; padding: 12px 7px; border: 1px solid #eee9e5; border-radius: 12px; color: #55565e; background: #fff; font-size: 9px; }
.choice-card > span { font-size: 21px; }
.choice-card > svg { position: absolute; top: 7px; right: 7px; color: var(--orange); }
.choice-card.selected, .meal-choice.selected { border-color: #ffad8a; color: #c94a18; background: #fff7f2; box-shadow: 0 0 0 2px rgba(255,90,31,.055); }
.chip-select-grid { display: flex; flex-wrap: wrap; align-content: start; gap: 8px; }
.select-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; border: 1px solid #eee9e5; border-radius: 999px; color: #666872; background: #fff; font-size: 10px; font-weight: 650; }
.select-chip.selected { border-color: #ffc5ac; color: #c94a18; background: #fff3ec; }
.budget-control { display: grid; gap: 9px; }
.budget-control > strong { color: var(--orange); font: 800 25px 'Manrope', sans-serif; }
.budget-control input { width: 100%; accent-color: var(--orange); }
.budget-control > div { display: flex; justify-content: space-between; color: #999aa0; font-size: 9px; }
.meal-choice-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.meal-choice { display: flex; align-items: center; gap: 9px; min-height: 47px; padding: 9px 11px; border: 1px solid #eee9e5; border-radius: 11px; color: #5b5c64; background: #fff; text-align: left; font-size: 10px; }
.meal-choice > span { font-size: 17px; }
.meal-choice > svg { margin-left: auto; color: var(--orange); }
.onboarding-footer { display: flex; align-items: center; justify-content: space-between; gap: 15px; padding-top: 25px; }
.onboarding-footer > span { color: #999aa0; font-size: 9px; }
.student-dashboard { padding-block: 44px 80px; }
.dashboard-welcome { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 28px; }
.dashboard-welcome h1 { margin: 12px 0 5px; font: 800 clamp(29px, 4vw, 39px) 'Manrope', sans-serif; letter-spacing: -1.8px; }
.dashboard-welcome h1 span { font-size: .75em; }
.dashboard-welcome p { margin: 0; color: #747680; font-size: 12px; }
.dashboard-location { display: flex; align-items: center; gap: 6px; margin-top: 12px; color: #92939a; font-size: 10px; }
.live-dot { width: 6px; height: 6px; border-radius: 50%; background: #249b62; }
.dashboard-avatar, .nav-avatar { display: grid; width: 45px; height: 45px; flex: 0 0 auto; place-items: center; border-radius: 50%; color: #c84b1b; background: #ffede3; font: 800 14px 'Manrope', sans-serif; }
.profile-nav-link { display: inline-flex; align-items: center; gap: 7px; color: #575963; font-size: 10px; font-weight: 750; }
.nav-avatar { width: 28px; height: 28px; font-size: 10px; }
.nav-logout { border: 0; color: #777982; background: transparent; font-size: 10px; font-weight: 750; }
.nav-logout:hover { color: var(--orange); }
.dashboard-pulse-grid { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 14px; }
.pulse-card { display: flex; min-height: 207px; flex-direction: column; align-items: flex-start; padding: 21px; border: 1px solid #eee8e2; border-radius: 17px; background: #fff; }
.pulse-card-featured { color: #fff; border-color: #ed5a22; background: linear-gradient(135deg, #ff713b, #e94c14); }
.pulse-card-top { display: flex; width: 100%; align-items: center; justify-content: space-between; }
.pulse-icon { display: grid; width: 37px; height: 37px; place-items: center; border-radius: 11px; color: #fff; background: rgba(255,255,255,.17); }
.pulse-icon-cream { color: #d95420; background: #fff0e7; }
.pulse-icon-green { color: #258354; background: #eaf8f0; }
.pulse-label { margin-top: 20px; color: #a0a1a8; font-size: 8px; font-weight: 850; letter-spacing: .09em; }
.pulse-card-featured .pulse-label { color: rgba(255,255,255,.73); }
.pulse-card h2 { max-width: 390px; margin: 7px 0 6px; font: 800 21px/1.18 'Manrope', sans-serif; letter-spacing: -.65px; }
.pulse-card > p { margin: 7px 0 12px; color: #8b8c93; font-size: 9px; line-height: 1.65; }
.pulse-card-featured > p { max-width: 460px; color: rgba(255,255,255,.8); }
.pulse-card > a { display: inline-flex; align-items: center; gap: 6px; margin-top: auto; color: #d95520; font-size: 9px; font-weight: 800; }
.pulse-card-featured > a { color: #fff; }
.pulse-number { margin-top: 9px; color: #303137; font: 800 31px 'Manrope', sans-serif; }
.pulse-text-value { margin-top: 11px; color: #303137; font: 800 19px 'Manrope', sans-serif; }
.dashboard-section { margin-top: 48px; }
.dashboard-dish-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.text-link { display: inline-flex; align-items: center; gap: 6px; color: #d95520; font-size: 10px; font-weight: 800; }
.dashboard-ai-banner { display: flex; align-items: center; gap: 16px; margin-top: 48px; padding: 21px 24px; border-radius: 17px; color: #fff; background: #282522; }
.dashboard-ai-banner > span { display: grid; width: 43px; height: 43px; flex: 0 0 auto; place-items: center; border-radius: 13px; color: #fff; background: var(--orange); }
.dashboard-ai-banner div { margin-right: auto; }
.dashboard-ai-banner strong { font: 800 14px 'Manrope', sans-serif; }
.dashboard-ai-banner p { margin: 5px 0 0; color: rgba(255,255,255,.62); font-size: 10px; }
.profile-page { padding-block: 55px 80px; }
.profile-heading { margin-bottom: 27px; }
.profile-layout { display: grid; grid-template-columns: 290px 1fr; align-items: start; gap: 18px; }
.profile-summary, .profile-form-card { padding: 25px; border: 1px solid #eee8e2; border-radius: 18px; background: #fff; }
.profile-summary { display: grid; justify-items: start; gap: 10px; }
.profile-large-avatar { display: grid; width: 58px; height: 58px; place-items: center; border-radius: 18px; color: #c84b1b; background: #ffede3; font: 800 20px 'Manrope', sans-serif; }
.profile-summary h2 { margin: 3px 0 0; font: 800 17px 'Manrope', sans-serif; }
.profile-summary > p { margin: -5px 0 3px; color: #96979e; font-size: 10px; }
.profile-summary-divider { width: 100%; height: 1px; margin: 8px 0; background: #f0ece8; }
.profile-summary > div:not(.profile-summary-divider) { display: grid; gap: 4px; }
.profile-summary small { color: #a1a2a8; font-size: 8px; font-weight: 850; letter-spacing: .06em; }
.profile-summary strong { color: #50515a; font-size: 10px; }
.profile-form-title { display: flex; align-items: center; gap: 13px; margin-bottom: 24px; }
.profile-form-title .auth-icon { margin: 0; }
.profile-form-title h2 { margin: 0 0 4px; font: 800 16px 'Manrope', sans-serif; }
.profile-form-title p { margin: 0; color: #96979e; font-size: 10px; }
.profile-actions { display: flex; flex-wrap: wrap; gap: 9px; margin-top: 6px; }
.profile-preferences { margin-top: 25px; padding: 17px; border-radius: 12px; background: #fff8f3; }
.profile-preferences > div { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.profile-preferences strong { color: #484950; font-size: 11px; }
.profile-preferences span { color: #999aa0; font-size: 9px; }
.profile-preferences p { margin: 9px 0 0; color: #73747c; font-size: 10px; }
.profile-preferences .profile-note { display: block; margin-top: 10px; line-height: 1.6; }
@media (max-width: 980px) {
  .auth-page { grid-template-columns: 1fr; gap: 25px; }
  .auth-aside { min-height: 300px; padding: 32px; }
  .auth-aside h1 { max-width: 620px; font-size: 39px; }
  .auth-aside-note, .auth-food-tiles { margin-top: 22px; }
  .auth-card-wrap { place-items: start center; }
  .dashboard-pulse-grid { grid-template-columns: 1fr 1fr; }
  .pulse-card-featured { grid-column: 1 / -1; }
  .dashboard-dish-grid { grid-template-columns: repeat(2, minmax(0,1fr)); }
}
@media (max-width: 680px) {
  .auth-page { width: min(100% - 30px, 520px); padding-block: 22px 42px; gap: 15px; }
  .auth-aside { min-height: 245px; padding: 23px; border-radius: 18px; }
  .auth-aside h1 { margin: 17px 0 9px; font-size: 30px; letter-spacing: -1.5px; }
  .auth-aside > p { margin: 0; font-size: 10px; }
  .auth-aside-note { margin-top: 15px; padding: 10px; }
  .auth-aside-note > span { width: 32px; height: 32px; }
  .auth-aside-note small { font-size: 8px; }
  .auth-food-tiles { margin-top: 16px; }
  .auth-food-tiles span { width: 43px; height: 43px; border-radius: 13px; font-size: 22px; }
  .auth-card { padding: 24px 19px; border-radius: 17px; }
  .auth-card h2 { font-size: 24px; }
  .form-two-col { grid-template-columns: 1fr; }
  .onboarding-page { padding-block: 32px 50px; }
  .onboarding-heading h1 { font-size: 34px; }
  .onboarding-card { padding: 19px 16px; border-radius: 16px; }
  .preference-section { grid-template-columns: 1fr; gap: 15px; padding-block: 18px; }
  .choice-row { gap: 6px; }
  .choice-card { min-height: 82px; font-size: 8px; }
  .onboarding-footer { align-items: stretch; flex-direction: column; }
  .onboarding-footer .button { width: 100%; }
  .student-dashboard { padding-block: 29px 55px; }
  .dashboard-welcome h1 { font-size: 29px; }
  .dashboard-location { max-width: 285px; line-height: 1.5; }
  .dashboard-pulse-grid { grid-template-columns: 1fr; }
  .pulse-card-featured { grid-column: auto; }
  .dashboard-dish-grid { grid-template-columns: repeat(2, minmax(0,1fr)); }
  .dashboard-ai-banner { align-items: flex-start; flex-wrap: wrap; padding: 17px; }
  .dashboard-ai-banner div { width: calc(100% - 62px); }
  .dashboard-ai-banner .button { width: 100%; }
  .profile-page { padding-block: 35px 55px; }
  .profile-layout { grid-template-columns: 1fr; }
  .profile-summary { grid-template-columns: auto 1fr; align-items: center; }
  .profile-summary h2, .profile-summary > p, .profile-summary > .badge { grid-column: 2; }
  .profile-large-avatar { grid-row: 1 / span 3; }
  .profile-summary-divider, .profile-summary > div:not(.profile-summary-divider) { grid-column: 1 / -1; }
  .profile-preferences > div { align-items: flex-start; flex-direction: column; gap: 4px; }
}
@media (prefers-reduced-motion: reduce) {
  .auth-aside, .auth-card, .choice-card, .select-chip, .meal-choice { scroll-behavior: auto; transition: none; }
}
```
