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
app.use('/api/discovery', discoveryRoutes);
app.use('/api/swiggy', swiggyRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/gems', gemsRoutes);
app.use('/api/insights', insightsRoutes);

app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error?.code === 11000) {
    res.status(409).json({ message: 'An account with this email already exists.' }); return;
  }
  const upstreamStatus = Number(error?.status);
  if (upstreamStatus >= 400 && upstreamStatus < 500) {
    res.status(upstreamStatus).json({ message: typeof error?.message === 'string' ? error.message : 'The connected service rejected the request.' });
    return;
  }
  // Avoid logging request bodies or upstream payloads that may contain account data.
  console.error(`[CampusLoop API] ${error?.name || 'Error'}: ${error?.message || 'Unhandled server error'}`);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});
