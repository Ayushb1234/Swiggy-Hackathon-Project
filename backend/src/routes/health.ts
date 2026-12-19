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
