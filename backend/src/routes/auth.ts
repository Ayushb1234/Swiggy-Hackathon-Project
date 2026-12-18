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
