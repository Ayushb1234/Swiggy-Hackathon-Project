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

// Runs first so every response, including body-parser errors, carries a request ID.
app.use(requestLogger);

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
