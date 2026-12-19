import { Router, type Request, type Response, type NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/requireAuth.js';
import { buildAiReply, getAiAvailability, validateChatMessages } from '../services/aiAssistant.js';

const router = Router();
router.use(requireAuth);
router.use(rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'You have sent too many AI requests. Please wait a minute and try again.' },
}));

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { handler(req, res, next).catch(next); };
}

router.get('/status', asyncRoute(async (req, res) => {
  res.json(await getAiAvailability(req.user!._id.toString()));
}));

router.post('/chat', asyncRoute(async (req, res) => {
  let messages;
  try {
    messages = validateChatMessages(req.body?.messages);
  } catch (error) {
    res.status(400).json({ message: error instanceof Error ? error.message : 'Invalid chat request.' });
    return;
  }

  const user: any = req.user;
  const result = await buildAiReply({
    userId: user._id.toString(),
    fullName: user.fullName,
    college: user.college,
    campusLocation: user.campusLocation,
    preferences: user.preferences || {},
  }, messages);
  res.json(result);
}));

export default router;
