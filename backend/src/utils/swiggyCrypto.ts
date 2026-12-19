import { createHash, createHmac, randomBytes } from 'node:crypto';

export function createPkcePair() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

export function createOAuthState() {
  return randomBytes(32).toString('base64url');
}

export function hashOAuthState(state: string) {
  return createHash('sha256').update(state).digest('hex');
}

export function pseudonymousContributorKey(userId: string) {
  const key = process.env.SWIGGY_TOKEN_ENCRYPTION_KEY;
  if (!key) throw new Error('SWIGGY_TOKEN_ENCRYPTION_KEY is not configured.');
  return createHmac('sha256', Buffer.from(key, 'base64')).update(`campusloop-contributor:${userId}`).digest('hex');
}

export function sourceFingerprint(userId: string, orderId: string, itemKey: string) {
  const key = process.env.SWIGGY_TOKEN_ENCRYPTION_KEY;
  if (!key) throw new Error('SWIGGY_TOKEN_ENCRYPTION_KEY is not configured.');
  return createHmac('sha256', Buffer.from(key, 'base64'))
    .update(`campusloop-order-line:${userId}:${orderId}:${itemKey}`)
    .digest('hex');
}
