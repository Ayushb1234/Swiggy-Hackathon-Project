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

    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as TokenPayload;
    } catch {
      res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
      return;
    }

    const user = await User.findById(payload.sub);

    if (!user) {
      res.status(401).json({ message: 'Your account could not be found. Please sign in again.' });
      return;
    }

    req.user = user as unknown as Express.Request['user'];
    next();
  } catch (error) {
    // A database or configuration failure is a server error, not an expired session.
    next(error);
  }
}
