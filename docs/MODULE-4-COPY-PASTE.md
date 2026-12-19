# CampusLoop — Module 4: Swiggy Integration
## Complete file-by-file copy/paste guide

**Use this inside your existing CampusLoop repository. Do not create a new repository, do not extract this guide into a second app, and do not replace the whole project.** Each section says `CREATE`, `REPLACE`, or `APPEND` and contains the complete source for that change.

## What Module 4 adds

- Per-student Swiggy delegated OAuth 2.1 + PKCE connection flow.
- Server-side AES-256-GCM encrypted access and refresh tokens, plus refresh-token rotation handling.
- Live saved-address lookup and user confirmation if there are multiple addresses.
- MCP initialize handshake and per-user `tools/list` discovery before tool calls.
- Personal recent/active food orders, read-only order details and CSV export.
- Optional campus food contribution, off by default and synced only on manual user action.
- Disconnect, token revocation attempt and cleanup of that contributor’s saved signals.
- No fake order history is displayed.

## Swiggy approval and platform-access boundary

CampusLoop is a multi-user platform. This implementation therefore follows Swiggy’s delegated, per-user auth model—not one shared Swiggy login. Swiggy documents OAuth 2.1 + PKCE, exact-match callback URIs, and an access/onboarding process for platform integrations. Real account connections will remain disabled until the chosen Swiggy environment allows the CampusLoop callback and client registration. Staging and production MCP base URLs are configurable.

## 0. Commit Module 3 first

```bash
git add .
git commit -m "module 3: food discovery completed"
git push
```

## 1. File change manifest

| Action | Path |
|---|---|
| **CREATE** | `backend/src/models/SwiggyConnection.ts` |
| **CREATE** | `backend/src/models/SwiggyOAuthAttempt.ts` |
| **CREATE** | `backend/src/models/CampusFoodSignal.ts` |
| **CREATE** | `backend/src/utils/secretBox.ts` |
| **CREATE** | `backend/src/utils/swiggyCrypto.ts` |
| **CREATE** | `backend/src/services/swiggyMcp.ts` |
| **CREATE** | `backend/src/routes/swiggy.ts` |
| **CREATE** | `backend/src/scripts/registerSwiggyClient.ts` |
| **CREATE** | `src/lib/swiggyApi.ts` |
| **CREATE** | `src/pages/SwiggyIntegrationPage.tsx` |
| **REPLACE** | `backend/src/app.ts` |
| **REPLACE** | `backend/package.json` |
| **REPLACE** | `backend/.env.example` |
| **REPLACE** | `src/app/App.tsx` |
| **APPEND** | `src/styles/globals.css` — paste the new Module 4 block at the bottom |
| **APPEND** | `README.md` — add the project overview note below |
| **APPEND** | `backend/README.md` — add the backend setup note below |

## 2. Complete source code

Copy each code block into exactly the named path. For `CREATE`, make the file and paste the full block. For `REPLACE`, replace the entire existing file with the block.

### CREATE — `backend/src/models/SwiggyConnection.ts`

```typescript
import { Schema, model, type InferSchemaType } from 'mongoose';

const swiggyConnectionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    encryptedAccessToken: { type: String, required: true, select: false },
    encryptedRefreshToken: { type: String, required: true, select: false },
    accessTokenExpiresAt: { type: Date, required: true },
    selectedAddressId: { type: String, default: null },
    analyticsConsent: { type: Boolean, default: false },
    lastContributionSyncAt: { type: Date, default: null },
    connectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export type SwiggyConnectionShape = InferSchemaType<typeof swiggyConnectionSchema>;
export const SwiggyConnection = model('SwiggyConnection', swiggyConnectionSchema);
```

### CREATE — `backend/src/models/SwiggyOAuthAttempt.ts`

```typescript
import { Schema, model } from 'mongoose';

const swiggyOAuthAttemptSchema = new Schema(
  {
    stateHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    encryptedCodeVerifier: { type: String, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

export const SwiggyOAuthAttempt = model('SwiggyOAuthAttempt', swiggyOAuthAttemptSchema);
```

### CREATE — `backend/src/models/CampusFoodSignal.ts`

```typescript
import { Schema, model } from 'mongoose';

const campusFoodSignalSchema = new Schema(
  {
    // Pseudonymous HMAC, not a CampusLoop user id or email.
    contributorKey: { type: String, required: true, index: true },
    // HMAC fingerprint prevents re-importing the same order line without storing its order id.
    sourceFingerprint: { type: String, required: true, unique: true },
    restaurantName: { type: String, required: true, maxlength: 120 },
    dishName: { type: String, required: true, maxlength: 120 },
    quantity: { type: Number, required: true, min: 1, max: 100 },
    mealPeriod: { type: String, enum: ['breakfast', 'lunch', 'snacks', 'dinner'], required: true },
    dateBucket: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  },
  { timestamps: true },
);

campusFoodSignalSchema.index({ dateBucket: 1, mealPeriod: 1, dishName: 1 });
export const CampusFoodSignal = model('CampusFoodSignal', campusFoodSignalSchema);
```

### CREATE — `backend/src/utils/secretBox.ts`

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function encryptionKey(): Buffer {
  const raw = process.env.SWIGGY_TOKEN_ENCRYPTION_KEY;
  if (!raw) throw new Error('SWIGGY_TOKEN_ENCRYPTION_KEY is not configured.');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) {
    throw new Error('SWIGGY_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }
  return key;
}

export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${ciphertext.toString('base64url')}`;
}

export function decryptSecret(value: string): string {
  const [version, ivText, tagText, ciphertextText] = value.split(':');
  if (version !== 'v1' || !ivText || !tagText || !ciphertextText) {
    throw new Error('Stored encrypted secret has an unsupported format.');
  }
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivText, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextText, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
```

### CREATE — `backend/src/utils/swiggyCrypto.ts`

```typescript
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
```

### CREATE — `backend/src/services/swiggyMcp.ts`

```typescript
import { SwiggyConnection } from '../models/SwiggyConnection.js';
import { decryptSecret, encryptSecret } from '../utils/secretBox.js';

export function getSwiggyMcpBaseUrl() {
  const configured = (process.env.SWIGGY_MCP_BASE_URL || 'https://mcp.swiggy.com').replace(/\/$/, '');
  const url = new URL(configured);
  const allowedHosts = new Set(['mcp.swiggy.com', 'mcp-staging.swiggy.com']);
  if (url.protocol !== 'https:' || !allowedHosts.has(url.hostname)) {
    throw new Error('SWIGGY_MCP_BASE_URL must use the official Swiggy MCP production or staging host over HTTPS.');
  }
  return url.origin;
}

export class SwiggyMcpError extends Error {
  constructor(message: string, public status?: number, public rpcCode?: number) {
    super(message);
    this.name = 'SwiggyMcpError';
  }
}

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

function configuredClientId() {
  const value = process.env.SWIGGY_CLIENT_ID;
  if (!value) throw new Error('Swiggy client is not configured.');
  return value;
}

async function readJsonResponse(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch {
    // Streamable HTTP deployments may wrap JSON-RPC in SSE data frames.
    const dataLine = text.split(/\r?\n/).find((line) => line.startsWith('data:'));
    if (dataLine) {
      try { return JSON.parse(dataLine.slice(5).trim()); } catch { /* use the safe error below */ }
    }
    throw new SwiggyMcpError('Swiggy returned an unreadable response.', response.status);
  }
}

async function refreshConnection(connection: any): Promise<string> {
  const refreshToken = decryptSecret(connection.encryptedRefreshToken);
  const response = await fetch(`${getSwiggyMcpBaseUrl()}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: refreshToken }),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await readJsonResponse(response) as TokenResponse;
  if (!response.ok || !payload.access_token) {
    throw new SwiggyMcpError(payload.error === 'invalid_grant' ? 'Your Swiggy session expired or was revoked. Disconnect and connect Swiggy again.' : (payload.error_description || 'Your Swiggy session could not be refreshed. Please reconnect.'), response.status);
  }

  const nextRefreshToken = payload.refresh_token || payload.access_token;
  const expiresIn = Number(payload.expires_in || 0);
  if (!expiresIn) throw new SwiggyMcpError('Swiggy refresh response did not include token expiry.');

  connection.encryptedAccessToken = encryptSecret(payload.access_token);
  connection.encryptedRefreshToken = encryptSecret(nextRefreshToken);
  connection.accessTokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
  await connection.save();
  return payload.access_token;
}

async function getFreshAccessToken(connection: any): Promise<string> {
  if (new Date(connection.accessTokenExpiresAt).getTime() <= Date.now() + 60_000) {
    return refreshConnection(connection);
  }
  return decryptSecret(connection.encryptedAccessToken);
}

async function postMcpJsonRpc(accessToken: string, body: Record<string, unknown>) {
  const response = await fetch(`${getSwiggyMcpBaseUrl()}/food`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });

  const envelope = await readJsonResponse(response);
  if (!response.ok) {
    throw new SwiggyMcpError(
      response.status === 419
        ? 'Your Swiggy session was revoked. Disconnect and connect Swiggy again.'
        : (envelope?.message || envelope?.error?.message || 'Swiggy request failed.'),
      response.status === 419 ? 401 : response.status,
    );
  }
  if (envelope?.error) {
    throw new SwiggyMcpError(
      envelope.error.message || 'Swiggy MCP request failed.',
      undefined,
      Number(envelope.error.code),
    );
  }
  return envelope;
}

async function rawToolCall(accessToken: string, name: string, args: Record<string, unknown>) {
  // Swiggy uses stateless Streamable HTTP, but the MCP client still follows
  // the documented initialize -> initialized -> tools/list -> tools/call flow.
  await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'CampusLoop', version: '1.0.0' },
    },
  });

  await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    method: 'notifications/initialized',
  });

  const toolListEnvelope = await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  });
  const availableTools = toolListEnvelope?.result?.tools;
  if (!Array.isArray(availableTools) || !availableTools.some((tool: any) => tool?.name === name)) {
    throw new SwiggyMcpError(`The connected Swiggy account does not currently expose the ${name} tool.`, 403);
  }

  const envelope = await postMcpJsonRpc(accessToken, {
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name, arguments: args },
  });

  const result = envelope?.result ?? envelope;
  if (result?.isError) {
    const message = Array.isArray(result.content)
      ? result.content.find((item: any) => item.type === 'text')?.text
      : undefined;
    throw new SwiggyMcpError(message || 'Swiggy could not complete that request.');
  }

  let payload = result?.structuredContent ?? result?.data ?? result;
  if (!result?.structuredContent && Array.isArray(result?.content)) {
    const textBlock = result.content.find((item: any) => item.type === 'text')?.text;
    if (typeof textBlock === 'string') {
      try { payload = JSON.parse(textBlock); } catch { /* structured content is preferred */ }
    }
  }
  if (payload?.success === false) {
    throw new SwiggyMcpError(payload?.error?.message || payload?.message || 'Swiggy tool returned an error.');
  }
  return payload?.data ?? payload;
}

export async function callSwiggyForUser(userId: string, name: string, args: Record<string, unknown>) {
  const connection = await SwiggyConnection.findOne({ userId }).select('+encryptedAccessToken +encryptedRefreshToken');
  if (!connection) throw new SwiggyMcpError('Connect your Swiggy account first.', 409);

  let accessToken = await getFreshAccessToken(connection);
  try {
    return await rawToolCall(accessToken, name, args);
  } catch (error) {
    const authFailure = error instanceof SwiggyMcpError && (error.status === 401 || error.rpcCode === -32001);
    if (!authFailure) throw error;
    accessToken = await refreshConnection(connection);
    return rawToolCall(accessToken, name, args);
  }
}

export async function revokeSwiggySession(userId: string) {
  const connection = await SwiggyConnection.findOne({ userId }).select('+encryptedAccessToken +encryptedRefreshToken');
  if (!connection) return;
  try {
    const accessToken = await getFreshAccessToken(connection);
    await fetch(`${getSwiggyMcpBaseUrl()}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Local disconnect must still remove the stored connection if Swiggy is unavailable.
  }
  await SwiggyConnection.deleteOne({ _id: connection._id });
}

export async function exchangeAuthorizationCode(code: string, verifier: string, redirectUri: string) {
  const response = await fetch(`${getSwiggyMcpBaseUrl()}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      client_id: configuredClientId(),
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await readJsonResponse(response) as TokenResponse;
  if (!response.ok || !payload.access_token) {
    throw new SwiggyMcpError(payload.error_description || payload.error || 'Could not complete Swiggy authorization.', response.status);
  }
  const expiresIn = Number(payload.expires_in || 0);
  if (!expiresIn) throw new SwiggyMcpError('Swiggy authorization response did not include token expiry.');
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token || payload.access_token,
    expiresAt: new Date(Date.now() + expiresIn * 1000),
  };
}

export function swiggyIntegrationConfigured() {
  const redirectUri = process.env.SWIGGY_REDIRECT_URI;
  const key = process.env.SWIGGY_TOKEN_ENCRYPTION_KEY;
  let validRedirect = false;
  try {
    if (redirectUri) {
      const parsed = new URL(redirectUri);
      validRedirect = parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost');
    }
  } catch { validRedirect = false; }
  return Boolean(process.env.SWIGGY_CLIENT_ID && validRedirect && key && Buffer.from(key, 'base64').length === 32);
}
```

### CREATE — `backend/src/routes/swiggy.ts`

```typescript
import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { SwiggyConnection } from '../models/SwiggyConnection.js';
import { SwiggyOAuthAttempt } from '../models/SwiggyOAuthAttempt.js';
import { CampusFoodSignal } from '../models/CampusFoodSignal.js';
import { encryptSecret, decryptSecret } from '../utils/secretBox.js';
import { createOAuthState, createPkcePair, hashOAuthState, pseudonymousContributorKey, sourceFingerprint } from '../utils/swiggyCrypto.js';
import { callSwiggyForUser, exchangeAuthorizationCode, getSwiggyMcpBaseUrl, revokeSwiggySession, swiggyIntegrationConfigured } from '../services/swiggyMcp.js';

const router = Router();

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { handler(req, res, next).catch(next); };
}

function frontendRedirect(params: Record<string, string>) {
  const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  const url = new URL('/integrations/swiggy', origin);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return url.toString();
}

// OAuth callback is intentionally public: Swiggy redirects the browser here.
// The one-time state value binds the callback to the signed-in CampusLoop user.
router.get('/callback', asyncRoute(async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
  if (oauthError) { res.redirect(frontendRedirect({ swiggy_error: 'authorization_denied' })); return; }
  if (!code || !state || state.length > 300) { res.redirect(frontendRedirect({ swiggy_error: 'invalid_callback' })); return; }

  const attempt = await SwiggyOAuthAttempt.findOneAndDelete({ stateHash: hashOAuthState(state), expiresAt: { $gt: new Date() } });
  if (!attempt) { res.redirect(frontendRedirect({ swiggy_error: 'state_expired' })); return; }

  try {
    const redirectUri = process.env.SWIGGY_REDIRECT_URI;
    if (!redirectUri) throw new Error('Swiggy redirect URI is not configured.');
    const verifier = decryptSecret(attempt.encryptedCodeVerifier);
    const tokens = await exchangeAuthorizationCode(code, verifier, redirectUri);
    await SwiggyConnection.findOneAndUpdate(
      { userId: attempt.userId },
      {
        $set: {
          encryptedAccessToken: encryptSecret(tokens.accessToken),
          encryptedRefreshToken: encryptSecret(tokens.refreshToken),
          accessTokenExpiresAt: tokens.expiresAt,
          connectedAt: new Date(),
        },
        $setOnInsert: { selectedAddressId: null, analyticsConsent: false },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    res.redirect(frontendRedirect({ connected: '1' }));
  } catch {
    res.redirect(frontendRedirect({ swiggy_error: 'token_exchange_failed' }));
  }
}));

router.use(requireAuth);

router.get('/status', asyncRoute(async (req, res) => {
  const connection = await SwiggyConnection.findOne({ userId: req.user!._id });
  res.json({
    configured: swiggyIntegrationConfigured(),
    connected: Boolean(connection),
    connectedAt: connection?.connectedAt ?? null,
    tokenExpiresAt: connection?.accessTokenExpiresAt ?? null,
    selectedAddressId: connection?.selectedAddressId ?? null,
    analyticsConsent: connection?.analyticsConsent ?? false,
    mode: connection ? 'live' : 'not-connected',
  });
}));

router.post('/connect/start', asyncRoute(async (req, res) => {
  if (!swiggyIntegrationConfigured()) {
    res.status(503).json({ message: 'Live Swiggy access is not configured yet. Complete Swiggy platform onboarding, set the client ID, exact callback URL and encryption key in backend/.env.' });
    return;
  }

  const redirectUri = process.env.SWIGGY_REDIRECT_URI!;
  const { verifier, challenge } = createPkcePair();
  const state = createOAuthState();
  await SwiggyOAuthAttempt.create({
    stateHash: hashOAuthState(state),
    userId: req.user!._id,
    encryptedCodeVerifier: encryptSecret(verifier),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const authorize = new URL('/auth/authorize', getSwiggyMcpBaseUrl());
  authorize.searchParams.set('response_type', 'code');
  authorize.searchParams.set('client_id', process.env.SWIGGY_CLIENT_ID!);
  authorize.searchParams.set('redirect_uri', redirectUri);
  authorize.searchParams.set('code_challenge', challenge);
  authorize.searchParams.set('code_challenge_method', 'S256');
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('scope', 'mcp:tools');
  res.json({ authorizationUrl: authorize.toString() });
}));

router.get('/addresses', asyncRoute(async (req, res) => {
  const connection = await SwiggyConnection.findOne({ userId: req.user!._id });
  if (!connection) { res.status(409).json({ message: 'Connect your Swiggy account first.' }); return; }
  const pageValue = Number(req.query.page ?? 1);
  const page = Number.isInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 100) : 1;
  const result = await callSwiggyForUser(req.user!._id.toString(), 'get_addresses', { page, pageSize: 10 });
  const addresses = Array.isArray(result?.addresses) ? result.addresses : [];
  const total = Number(result?.pagination?.total ?? addresses.length);
  let selectedAddressId = connection.selectedAddressId || null;
  if (selectedAddressId && !addresses.some((address: any) => address.id === selectedAddressId)) {
    // Keep a prior selection when the user is viewing a different page. Verify it separately on select.
    selectedAddressId = connection.selectedAddressId;
  } else if (!selectedAddressId && total === 1 && addresses.length === 1) {
    selectedAddressId = addresses[0].id;
    connection.selectedAddressId = selectedAddressId;
    await connection.save();
  }

  // Phone numbers are deliberately omitted; the student only needs the saved address labels.
  res.json({
    addresses: addresses.map((address: any) => ({ id: address.id, addressLine: address.addressLine, addressCategory: address.addressCategory, addressTag: address.addressTag })),
    pagination: result?.pagination ?? { page, pageSize: 10, total, totalPages: 1, hasMore: false },
    selectedAddressId,
    needsSelection: total > 1 && !selectedAddressId,
    noSavedAddress: total === 0,
    resolution: result?.resolution ?? null,
  });
}));

router.post('/addresses/select', asyncRoute(async (req, res) => {
  const addressId = typeof req.body?.addressId === 'string' ? req.body.addressId.trim() : '';
  if (!addressId || addressId.length > 200) { res.status(400).json({ message: 'Choose a valid saved Swiggy address.' }); return; }
  const result = await callSwiggyForUser(req.user!._id.toString(), 'get_addresses', { explicitAddressId: addressId, page: 1, pageSize: 10 });
  const addresses = Array.isArray(result?.addresses) ? result.addresses : [];
  if (!addresses.some((address: any) => address.id === addressId)) {
    res.status(400).json({ message: 'That address was not returned by your connected Swiggy account. Refresh and choose one of the listed addresses.' }); return;
  }
  await SwiggyConnection.updateOne({ userId: req.user!._id }, { $set: { selectedAddressId: addressId } });
  res.json({ selectedAddressId: addressId, message: 'Swiggy delivery address selected.' });
}));

router.get('/orders', asyncRoute(async (req, res) => {
  const connection = await SwiggyConnection.findOne({ userId: req.user!._id });
  if (!connection) { res.status(409).json({ message: 'Connect your Swiggy account first.' }); return; }
  if (!connection.selectedAddressId) { res.status(409).json({ message: 'Select one of your saved Swiggy addresses before loading order history.' }); return; }

  const activeOnly = req.query.activeOnly === 'true';
  const countValue = Number(req.query.orderCount ?? 15);
  const orderCount = Number.isInteger(countValue) ? Math.max(1, Math.min(15, countValue)) : 15;
  const result = await callSwiggyForUser(req.user!._id.toString(), 'get_food_orders', {
    addressId: connection.selectedAddressId,
    ...(activeOnly ? { activeOnly: true } : {}),
    orderCount,
  });
  res.json({ orders: Array.isArray(result?.orders) ? result.orders : [], statusMessage: result?.statusMessage ?? null, source: 'swiggy-live' });
}));

router.get('/orders/:orderId', asyncRoute(async (req, res) => {
  const orderId = String(req.params.orderId || '').trim();
  if (!orderId || orderId.length > 200) { res.status(400).json({ message: 'Invalid Swiggy order ID.' }); return; }
  const result = await callSwiggyForUser(req.user!._id.toString(), 'get_food_order_details', { orderId });
  res.json({ order: result?.order ?? result, source: 'swiggy-live' });
}));

router.patch('/contribution/consent', asyncRoute(async (req, res) => {
  const enabled = req.body?.enabled;
  if (typeof enabled !== 'boolean') { res.status(400).json({ message: 'Consent must be true or false.' }); return; }
  const connection = await SwiggyConnection.findOne({ userId: req.user!._id });
  if (!connection) { res.status(409).json({ message: 'Connect your Swiggy account first.' }); return; }
  connection.analyticsConsent = enabled;
  await connection.save();
  if (!enabled) {
    await CampusFoodSignal.deleteMany({ contributorKey: pseudonymousContributorKey(req.user!._id.toString()) });
  }
  res.json({ enabled, message: enabled ? 'Campus food contribution enabled. You control every sync.' : 'Contribution disabled and your previously contributed signals deleted.' });
}));

function getIndiaTimeParts(value: unknown) {
  const date = new Date(String(value ?? ''));
  if (!Number.isFinite(date.getTime())) return null;
  const hour = Number(new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(date));
  const dateBucket = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const mealPeriod = hour >= 7 && hour < 11 ? 'breakfast' : hour >= 11 && hour < 15 ? 'lunch' : hour >= 15 && hour < 19 ? 'snacks' : 'dinner';
  return { hour, dateBucket, mealPeriod };
}

router.post('/contribution/sync', asyncRoute(async (req, res) => {
  const connection = await SwiggyConnection.findOne({ userId: req.user!._id });
  if (!connection) { res.status(409).json({ message: 'Connect your Swiggy account first.' }); return; }
  if (!connection.analyticsConsent) { res.status(403).json({ message: 'Enable optional campus contribution before syncing.' }); return; }
  if (!connection.selectedAddressId) { res.status(409).json({ message: 'Select a saved Swiggy address before syncing.' }); return; }

  const userId = req.user!._id.toString();
  const contributorKey = pseudonymousContributorKey(userId);
  const orderResult = await callSwiggyForUser(userId, 'get_food_orders', { addressId: connection.selectedAddressId, orderCount: 15 });
  const orders = Array.isArray(orderResult?.orders) ? orderResult.orders : [];
  let insertedSignals = 0;

  // Manual, sequential sync. Raw order details stay in memory and are never stored or logged.
  for (const summary of orders) {
    const orderId = String(summary?.orderId ?? '');
    if (!orderId) continue;
    let detail: any;
    try {
      const detailResult = await callSwiggyForUser(userId, 'get_food_order_details', { orderId });
      detail = detailResult?.order ?? detailResult;
    } catch {
      // Skip an order if Swiggy no longer exposes its details; do not block the full sync.
      continue;
    }

    const time = getIndiaTimeParts(detail?.order_time ?? summary?.orderedTime);
    if (!time || !Array.isArray(detail?.order_items)) continue;
    const restaurantName = String(detail?.restaurant_name ?? summary?.restaurantName ?? '').trim().slice(0, 120);
    if (!restaurantName) continue;

    for (const [index, item] of detail.order_items.entries()) {
      const dishName = String(item?.name ?? '').trim().slice(0, 120);
      const quantity = Math.max(1, Math.min(100, Number.parseInt(String(item?.quantity ?? '1'), 10) || 1));
      if (!dishName) continue;
      const itemKey = `${String(item?.item_id ?? dishName)}:${index}`;
      const fingerprint = sourceFingerprint(userId, orderId, itemKey);
      const write = await CampusFoodSignal.updateOne(
        { sourceFingerprint: fingerprint },
        { $setOnInsert: { contributorKey, sourceFingerprint: fingerprint, restaurantName, dishName, quantity, mealPeriod: time.mealPeriod, dateBucket: time.dateBucket } },
        { upsert: true },
      );
      if (write.upsertedCount) insertedSignals += 1;
    }
  }

  connection.set('lastContributionSyncAt', new Date());
  await connection.save();
  res.json({ ordersReviewed: orders.length, newSignals: insertedSignals, message: 'Sync complete. Only pseudonymous dish, restaurant, quantity, meal-period and day-level signals were retained.' });
}));

router.post('/disconnect', asyncRoute(async (req, res) => {
  const userId = req.user!._id.toString();
  await revokeSwiggySession(userId);
  await SwiggyOAuthAttempt.deleteMany({ userId });
  await CampusFoodSignal.deleteMany({ contributorKey: pseudonymousContributorKey(userId) });
  res.json({ connected: false, message: 'Swiggy disconnected from CampusLoop.' });
}));

export default router;
```

### CREATE — `backend/src/scripts/registerSwiggyClient.ts`

```typescript
import 'dotenv/config';

const baseUrl = (process.env.SWIGGY_MCP_BASE_URL || 'https://mcp.swiggy.com').replace(/\/$/, '');
const redirectUri = process.env.SWIGGY_REDIRECT_URI;

if (!redirectUri) {
  throw new Error('Set SWIGGY_REDIRECT_URI in backend/.env before registering the OAuth client.');
}

const parsedBase = new URL(baseUrl);
if (parsedBase.protocol !== 'https:' || !['mcp.swiggy.com', 'mcp-staging.swiggy.com'].includes(parsedBase.hostname)) {
  throw new Error('SWIGGY_MCP_BASE_URL must be the official Swiggy MCP production or staging host.');
}

const callback = new URL(redirectUri);
if (callback.protocol !== 'https:' && !(callback.protocol === 'http:' && callback.hostname === 'localhost')) {
  throw new Error('Swiggy requires HTTPS callbacks, except localhost for local development.');
}

const response = await fetch(`${baseUrl}/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    client_name: 'CampusLoop',
    redirect_uris: [redirectUri],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
  }),
  signal: AbortSignal.timeout(20_000),
});

const payload = await response.json() as { client_id?: string; error?: string; error_description?: string };
if (!response.ok || !payload.client_id) {
  throw new Error(payload.error_description || payload.error || `Swiggy OAuth client registration failed (${response.status}).`);
}

console.log('\nSwiggy OAuth client registered. Add this value to backend/.env:\n');
console.log(`SWIGGY_CLIENT_ID=${payload.client_id}`);
console.log('\nKeep the exact same SWIGGY_REDIRECT_URI registered with Swiggy. Do not commit backend/.env.\n');
```

### CREATE — `src/lib/swiggyApi.ts`

```typescript
import { apiRequest } from './api';

export type SwiggyStatus = {
  configured: boolean;
  connected: boolean;
  connectedAt: string | null;
  tokenExpiresAt: string | null;
  selectedAddressId: string | null;
  analyticsConsent: boolean;
  mode: 'live' | 'not-connected';
};

export type SwiggyAddress = {
  id: string;
  addressLine: string;
  addressCategory?: string;
  addressTag?: string;
};

export type SwiggyOrdersResponse = {
  orders: SwiggyOrderSummary[];
  statusMessage?: string | null;
  source: 'swiggy-live';
};

export type SwiggyOrderSummary = {
  orderId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantAreaName?: string;
  orderTotal: string;
  orderStatus: string;
  orderDeliveryStatus?: string;
  orderType: string;
  orderedItems: string;
  orderedTime: string;
  isActiveOrder: boolean;
};

export type SwiggyOrderItem = {
  item_id?: string;
  name: string;
  quantity: string;
  total?: string;
  subtotal?: string;
  final_price?: string;
  base_price?: string;
  is_veg?: string;
  variants?: Array<{ name: string; price: number }>;
  addons?: Array<{ name: string; price: number }>;
};

export type SwiggyOrderDetail = {
  order_id: number | string;
  order_items?: SwiggyOrderItem[];
  charges?: Record<string, string>;
  order_time?: string;
  confirmed_time?: string;
  order_status?: string;
  post_status?: string;
  restaurant_name?: string;
  restaurant_address?: string;
  restaurant_locality?: string;
  restaurant_cuisine?: string[];
  payment_method?: string;
  order_total?: number;
  item_total?: number;
  order_tax?: number;
  order_discount?: number;
  coupon_discount?: number;
  order_delivery_charge?: number;
  delivery_address?: { address?: string; area?: string; city?: string; name?: string };
};

export function swiggyRequest<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PATCH';
  token: string;
  body?: unknown;
}): Promise<T> {
  return apiRequest<T>(`/swiggy${path}`, options);
}

export function formatRupees(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
  }
  const text = String(value ?? '').trim();
  if (!text) return '—';
  return text.startsWith('₹') ? text : `₹${text}`;
}

export function downloadOrdersCsv(orders: SwiggyOrderSummary[]) {
  const columns = ['Order ID', 'Restaurant', 'Items', 'Total', 'Status', 'Ordered At'];
  const escape = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const rows = orders.map((order) => [order.orderId, order.restaurantName, order.orderedItems, order.orderTotal, order.orderStatus, order.orderedTime].map(escape).join(','));
  const csv = [columns.map(escape).join(','), ...rows].join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `campusloop-swiggy-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
```

### CREATE — `src/pages/SwiggyIntegrationPage.tsx`

```tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle, ArrowUpRight, CheckCircle2, Clock3, Download, ExternalLink,
  Link2, LoaderCircle, MapPin, RefreshCw, ShieldCheck, ShoppingBag, Store,
  Unplug, Utensils, Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  downloadOrdersCsv, formatRupees, swiggyRequest,
  type SwiggyAddress, type SwiggyOrderDetail, type SwiggyOrderSummary,
  type SwiggyOrdersResponse, type SwiggyStatus,
} from '../lib/swiggyApi';

type AddressResponse = {
  addresses: SwiggyAddress[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number; hasMore: boolean };
  selectedAddressId: string | null;
  needsSelection: boolean;
  noSavedAddress: boolean;
};

type OrderDetailResponse = { order: SwiggyOrderDetail; source: 'swiggy-live' };
type Notice = { kind: 'success' | 'error' | 'info'; text: string };

function humanDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value || 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function parseItems(value: string) {
  return value.split(/,|\n/).map((item) => item.trim()).filter(Boolean).slice(0, 4);
}

export function SwiggyIntegrationPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<SwiggyStatus | null>(null);
  const [addresses, setAddresses] = useState<SwiggyAddress[]>([]);
  const [addressPage, setAddressPage] = useState(1);
  const [addressPagination, setAddressPagination] = useState<AddressResponse['pagination'] | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [orders, setOrders] = useState<SwiggyOrderSummary[]>([]);
  const [activeOnly, setActiveOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [detail, setDetail] = useState<SwiggyOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [lastStatusMessage, setLastStatusMessage] = useState('');

  const loadAddresses = useCallback(async () => {
    if (!token) return;
    const result = await swiggyRequest<AddressResponse>(`/addresses?page=1`, { token });
    setAddresses(result.addresses);
    setAddressPage(1);
    setAddressPagination(result.pagination);
    setSelectedAddressId(result.selectedAddressId || '');
  }, [token]);

  const loadOrders = useCallback(async (nextActiveOnly = activeOnly) => {
    if (!token || !selectedAddressId) return;
    setOrdersLoading(true);
    setNotice(null);
    try {
      const result = await swiggyRequest<SwiggyOrdersResponse>(`/orders?activeOnly=${nextActiveOnly ? 'true' : 'false'}&orderCount=15`, { token });
      setOrders(result.orders);
      setLastStatusMessage(result.statusMessage || '');
    } catch (error) {
      setOrders([]);
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load Swiggy orders.' });
    } finally {
      setOrdersLoading(false);
    }
  }, [activeOnly, selectedAddressId, token]);

  const refreshStatus = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const result = await swiggyRequest<SwiggyStatus>('/status', { token });
      setStatus(result);
      if (result.connected) await loadAddresses();
      else { setAddresses([]); setOrders([]); setSelectedAddressId(''); }
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to check Swiggy connection.' });
    } finally {
      setLoading(false);
    }
  }, [loadAddresses, token]);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);

  useEffect(() => {
    const connected = searchParams.get('connected');
    const error = searchParams.get('swiggy_error');
    if (connected === '1') setNotice({ kind: 'success', text: 'Swiggy account connected successfully. Choose your saved address to load order history.' });
    if (error) {
      const messages: Record<string, string> = {
        authorization_denied: 'Swiggy authorization was cancelled.',
        invalid_callback: 'The Swiggy callback was incomplete. Start the connection again.',
        state_expired: 'The security state expired. Start the connection again.',
        token_exchange_failed: 'Swiggy could not complete authorization. Check the callback allowlist and try again.',
      };
      setNotice({ kind: 'error', text: messages[error] || 'Swiggy connection failed.' });
    }
    if (connected || error) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (status?.connected && selectedAddressId) void loadOrders(activeOnly);
  }, [activeOnly, loadOrders, selectedAddressId, status?.connected]);

  const selectedAddress = useMemo(() => addresses.find((address) => address.id === selectedAddressId), [addresses, selectedAddressId]);

  async function beginConnect() {
    if (!token) return;
    setConnecting(true); setNotice(null);
    try {
      const result = await swiggyRequest<{ authorizationUrl: string }>('/connect/start', { method: 'POST', token, body: {} });
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not start Swiggy connection.' });
      setConnecting(false);
    }
  }

  async function chooseAddress(addressId: string) {
    if (!token || !addressId) return;
    setNotice(null);
    try {
      await swiggyRequest('/addresses/select', { method: 'POST', token, body: { addressId } });
      setSelectedAddressId(addressId);
      setActiveOnly(false);
      setNotice({ kind: 'success', text: 'Address selected. Your order history will include orders across all saved Swiggy addresses.' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not select that address.' });
    }
  }

  async function loadMoreAddresses() {
    if (!token || !addressPagination?.hasMore) return;
    const nextPage = addressPage + 1;
    try {
      const result = await swiggyRequest<AddressResponse>(`/addresses?page=${nextPage}`, { token });
      setAddresses((current) => [...current, ...result.addresses]);
      setAddressPage(nextPage);
      setAddressPagination(result.pagination);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load more saved addresses.' });
    }
  }

  async function openOrder(orderId: string) {
    if (!token) return;
    setDetailLoading(true); setDetail(null);
    try {
      const result = await swiggyRequest<OrderDetailResponse>(`/orders/${encodeURIComponent(orderId)}`, { token });
      setDetail(result.order);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load order details.' });
    } finally { setDetailLoading(false); }
  }

  async function disconnect() {
    if (!token || !window.confirm('Disconnect Swiggy from CampusLoop? Your saved Swiggy session will be revoked where supported.')) return;
    try {
      await swiggyRequest('/disconnect', { method: 'POST', token, body: {} });
      setStatus((current) => current ? { ...current, connected: false, selectedAddressId: null, analyticsConsent: false } : current);
      setAddresses([]); setOrders([]); setSelectedAddressId(''); setDetail(null);
      setNotice({ kind: 'success', text: 'Swiggy has been disconnected.' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to disconnect Swiggy.' });
    }
  }

  async function changeConsent(enabled: boolean) {
    if (!token) return;
    setConsentBusy(true);
    try {
      await swiggyRequest('/contribution/consent', { method: 'PATCH', token, body: { enabled } });
      setStatus((current) => current ? { ...current, analyticsConsent: enabled } : current);
      setNotice({ kind: 'success', text: enabled ? 'Optional campus contribution enabled. Nothing syncs until you press Sync now.' : 'Consent revoked. Previously contributed signals have been deleted.' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to update consent.' });
    } finally { setConsentBusy(false); }
  }

  async function syncContribution() {
    if (!token) return;
    setSyncBusy(true);
    try {
      const result = await swiggyRequest<{ ordersReviewed: number; newSignals: number; message: string }>('/contribution/sync', { method: 'POST', token, body: {} });
      setNotice({ kind: 'success', text: `${result.message} Orders reviewed: ${result.ordersReviewed}. New aggregated signals: ${result.newSignals}.` });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Campus contribution sync failed.' });
    } finally { setSyncBusy(false); }
  }

  return (
    <section className="swiggy-page page-container">
      <div className="swiggy-page-heading">
        <div><span className="eyebrow">ACCOUNT INTEGRATION</span><h1>Your Swiggy, <span>connected.</span></h1><p>See your own food order history inside CampusLoop. Your Swiggy credentials stay with Swiggy.</p></div>
        <div className="swiggy-brand-mark"><span className="swiggy-brand-dot" /><strong>Swiggy</strong><small>FOOD</small></div>
      </div>

      <div className="swiggy-trust-banner"><ShieldCheck size={19} /><div><strong>Secure sign-in through Swiggy</strong><p>CampusLoop never asks for your Swiggy password or OTP. You authorize on Swiggy's own page using OAuth.</p></div></div>

      {notice && <div className={`swiggy-notice ${notice.kind}`} role="status"><span>{notice.kind === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}</span><p>{notice.text}</p><button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)}>×</button></div>}

      {loading ? <div className="swiggy-loading"><LoaderCircle className="spin" size={24} /> Checking connection…</div> : !status?.connected ? (
        <div className="swiggy-connect-card">
          <div className="swiggy-connect-icon"><Link2 size={27} /></div>
          <div className="swiggy-connect-copy"><span className="eyebrow">PERSONAL ORDER DASHBOARD</span><h2>Bring your Swiggy orders into CampusLoop.</h2><p>Connect your own account to view recent orders, active orders and order details. Your history is private to your CampusLoop account.</p><ul><li><CheckCircle2 size={15} /> Your latest food orders, across saved addresses</li><li><CheckCircle2 size={15} /> Detailed item and charge breakdowns</li><li><CheckCircle2 size={15} /> Download your order list as CSV</li></ul>
            <button className="button button-primary swiggy-connect-cta" type="button" onClick={beginConnect} disabled={!status?.configured || connecting}>{connecting ? <LoaderCircle className="spin" size={17} /> : <Link2 size={17} />}{connecting ? 'Connecting…' : 'Connect my Swiggy account'}<ArrowUpRight size={16} /></button>
            {!status?.configured && <p className="swiggy-config-note"><AlertCircle size={14} /> Live access is not configured yet. The project needs Swiggy platform onboarding, a client ID, an allowlisted callback URL and a token-encryption key. See the Module 4 setup guide.</p>}
          </div>
          <div className="swiggy-connect-side"><div className="swiggy-side-icon"><ShoppingBag size={30} /></div><strong>One place for your food history</strong><span>Personal orders · Private by default</span><div className="swiggy-side-line" /><span className="swiggy-side-small">No fake orders. No demo history shown as live data.</span></div>
        </div>
      ) : (
        <>
          <div className="swiggy-connected-bar"><div className="swiggy-connected-status"><span className="connected-indicator" /><div><strong>Swiggy connected</strong><small>Authorized to view your Swiggy Food data</small></div></div><div className="swiggy-connected-actions"><button type="button" className="button button-outline" onClick={() => void refreshStatus()}><RefreshCw size={15} /> Refresh</button><button type="button" className="button button-danger-outline" onClick={() => void disconnect()}><Unplug size={15} /> Disconnect</button></div></div>

          <div className="swiggy-order-panel">
            <div className="swiggy-panel-heading"><div><span className="eyebrow">YOUR PERSONAL HISTORY</span><h2>My Swiggy orders</h2><p>Orders are retrieved live from your connected Swiggy account.</p></div><button type="button" className="button button-outline" disabled={!orders.length} onClick={() => downloadOrdersCsv(orders)}><Download size={15} /> Export CSV</button></div>

            <div className="swiggy-address-picker"><div className="swiggy-address-label"><MapPin size={17} /><div><strong>Saved delivery address</strong><small>Choose an address to resolve the food-order request. History itself spans all saved addresses.</small></div></div><select value={selectedAddressId} onChange={(event) => void chooseAddress(event.target.value)} aria-label="Select a saved Swiggy address"><option value="">Select a Swiggy address</option>{addresses.map((address) => <option key={address.id} value={address.id}>{address.addressCategory ? `${address.addressCategory} · ` : ''}{address.addressLine}</option>)}</select><button type="button" className="button button-quiet" onClick={() => void loadAddresses()}><RefreshCw size={14} /> Refresh addresses</button></div>
            {addressPagination?.hasMore && <button className="swiggy-load-more" type="button" onClick={() => void loadMoreAddresses()}>Load more saved addresses</button>}
            {addresses.length === 0 && <div className="swiggy-empty"><MapPin size={24} /><strong>No saved Swiggy addresses found</strong><p>Add a delivery address in Swiggy, then refresh this section.</p></div>}

            {selectedAddress && <div className="swiggy-selected-address"><CheckCircle2 size={14} /> Using {selectedAddress.addressCategory || 'saved address'}: {selectedAddress.addressLine}</div>}
            {status.selectedAddressId && selectedAddressId && <div className="swiggy-history-note">Swiggy returns your latest orders across all saved addresses. The selected address is used only to resolve coordinates as required by Swiggy.</div>}

            <div className="swiggy-orders-toolbar"><div className="swiggy-tabs" role="tablist" aria-label="Order type"><button type="button" role="tab" aria-selected={!activeOnly} className={!activeOnly ? 'active' : ''} onClick={() => setActiveOnly(false)}>Recent orders</button><button type="button" role="tab" aria-selected={activeOnly} className={activeOnly ? 'active' : ''} onClick={() => setActiveOnly(true)}>Active orders</button></div><button className="button button-quiet" type="button" disabled={!selectedAddressId || ordersLoading} onClick={() => void loadOrders(activeOnly)}><RefreshCw size={14} /> Sync orders</button></div>

            {!selectedAddressId ? <div className="swiggy-empty"><MapPin size={24} /><strong>Choose your saved address first</strong><p>When multiple addresses exist, select the address you want CampusLoop to use for this request.</p></div> : ordersLoading ? <div className="swiggy-loading"><LoaderCircle className="spin" size={22} /> Fetching orders from Swiggy…</div> : orders.length === 0 ? <div className="swiggy-empty"><ShoppingBag size={24} /><strong>{activeOnly ? 'No active orders returned' : 'No recent orders returned'}</strong><p>{lastStatusMessage || 'Swiggy did not return any orders for this view.'}</p></div> : <div className="swiggy-orders-list">{orders.map((order) => <article className="swiggy-order-card" key={order.orderId}><div className="swiggy-order-icon"><Utensils size={19} /></div><div className="swiggy-order-main"><div className="swiggy-order-title"><strong>{order.restaurantName || 'Swiggy restaurant'}</strong><span className={order.isActiveOrder ? 'order-status active' : 'order-status'}>{order.orderDeliveryStatus || order.orderStatus}</span></div><p>{order.orderedItems || 'Items details available in order view'}</p><div className="swiggy-order-meta"><span><Clock3 size={13} /> {humanDate(order.orderedTime)}</span>{order.restaurantAreaName && <span><Store size={13} /> {order.restaurantAreaName}</span>}</div></div><div className="swiggy-order-end"><strong>{formatRupees(order.orderTotal)}</strong><button type="button" onClick={() => void openOrder(order.orderId)}>View details <ArrowUpRight size={14} /></button></div></article>)}</div>}
          </div>

          <div className="swiggy-contribution-card"><div className="swiggy-contribution-heading"><div className="swiggy-contribution-icon"><Utensils size={20} /></div><div><span className="eyebrow">OPTIONAL · YOUR CHOICE</span><h3>Contribute to campus food insights</h3><p>Help your campus discover popular dishes by sharing minimal, pseudonymous food signals.</p></div></div><div className="swiggy-consent-row"><div><strong>{status.analyticsConsent ? 'Contribution is enabled' : 'Contribution is off'}</strong><small>Nothing is synced automatically. You choose when to sync and can revoke consent at any time.</small></div><label className="swiggy-toggle"><input type="checkbox" checked={status.analyticsConsent} disabled={consentBusy} onChange={(event) => void changeConsent(event.target.checked)} /><span /></label></div>{status.analyticsConsent && <div className="swiggy-sync-row"><p>On manual sync, CampusLoop keeps only pseudonymous dish and restaurant names, quantity, meal period and day-level date. Raw order IDs, payment details, addresses, phone numbers and order totals are not retained.</p><button type="button" className="button button-primary" disabled={syncBusy || !selectedAddressId} onClick={() => void syncContribution()}>{syncBusy ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={15} />}{syncBusy ? 'Syncing…' : 'Sync my contribution now'}</button></div>}</div>
        </>
      )}

      {detailLoading && <div className="swiggy-modal-backdrop"><div className="swiggy-modal swiggy-modal-loading"><LoaderCircle className="spin" size={28} /> Loading order details…</div></div>}
      {detail && <div className="swiggy-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}><section className="swiggy-modal" role="dialog" aria-modal="true" aria-labelledby="swiggy-order-detail-title"><div className="swiggy-modal-heading"><div><span className="eyebrow">ORDER DETAILS</span><h2 id="swiggy-order-detail-title">{detail.restaurant_name || 'Your order'}</h2><p>Order #{detail.order_id}</p></div><button type="button" aria-label="Close order details" onClick={() => setDetail(null)}>×</button></div><div className="swiggy-detail-meta"><span><Clock3 size={14} /> {humanDate(detail.order_time || '')}</span><span className="order-status">{detail.post_status || detail.order_status || 'Status unavailable'}</span></div><h3>Items</h3><div className="swiggy-detail-items">{(detail.order_items || []).map((item, index) => <div key={`${item.item_id || item.name}-${index}`}><div><strong>{item.name}</strong><small>Qty {item.quantity}{item.variants?.length ? ` · ${item.variants.map((variant) => variant.name).join(', ')}` : ''}{item.addons?.length ? ` · ${item.addons.map((addon) => addon.name).join(', ')}` : ''}</small></div><span>{formatRupees(item.final_price || item.total || item.subtotal || item.base_price)}</span></div>)}</div><div className="swiggy-charge-list">{detail.item_total !== undefined && <div><span>Item total</span><strong>{formatRupees(detail.item_total)}</strong></div>}{detail.order_delivery_charge !== undefined && <div><span>Delivery charge</span><strong>{formatRupees(detail.order_delivery_charge)}</strong></div>}{detail.order_tax !== undefined && <div><span>Tax</span><strong>{formatRupees(detail.order_tax)}</strong></div>}{detail.order_discount !== undefined && <div><span>Discount</span><strong>−{formatRupees(detail.order_discount)}</strong></div>}<div className="swiggy-grand-total"><span>Order total</span><strong>{formatRupees(detail.order_total)}</strong></div></div>{detail.payment_method && <p className="swiggy-payment-info"><Wallet size={14} /> Payment method: {detail.payment_method}</p>}{detail.delivery_address?.address && <p className="swiggy-delivery-info"><MapPin size={14} /> Delivered to: {detail.delivery_address.address}</p>}<p className="swiggy-private-note"><ShieldCheck size={14} /> These details are visible only in your signed-in CampusLoop account.</p></section></div>}

      <p className="swiggy-footer-note"><ExternalLink size={13} /> CampusLoop is an independent campus discovery product and is not the official Swiggy application. Swiggy data appears only after the user authorizes access.</p>
    </section>
  );
}
```

### REPLACE — `backend/src/app.ts`

```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import discoveryRoutes from './routes/discovery.js';
import swiggyRoutes from './routes/swiggy.js';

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
```

### REPLACE — `backend/package.json`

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

### REPLACE — `backend/.env.example`

```dotenv
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/campusloop
# Generate a long random value. Do not commit backend/.env.
JWT_SECRET=replace-this-with-a-long-random-secret

# Swiggy delegated OAuth (leave blank until Swiggy onboarding / redirect allowlisting is complete)
SWIGGY_MCP_BASE_URL=https://mcp-staging.swiggy.com
SWIGGY_CLIENT_ID=
SWIGGY_REDIRECT_URI=http://localhost:4000/api/swiggy/callback
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
SWIGGY_TOKEN_ENCRYPTION_KEY=
```

### REPLACE — `src/app/App.tsx`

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
import { TrendingPage } from '../pages/TrendingPage';
import { RestaurantsPage } from '../pages/RestaurantsPage';
import { RestaurantDetailPage } from '../pages/RestaurantDetailPage';
import { SwiggyIntegrationPage } from '../pages/SwiggyIntegrationPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="trending" element={<TrendingPage />} />
          <Route path="restaurants" element={<RestaurantsPage />} />
          <Route path="restaurants/:slug" element={<RestaurantDetailPage />} />
          <Route path="ai" element={<ComingSoonPage moduleName="Module 5 — CampusLoop AI" />} />
          <Route path="gems" element={<ComingSoonPage moduleName="Module 6 — Local Gems" />} />
          <Route path="insights" element={<ComingSoonPage moduleName="Module 7 — Campus Intelligence" />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="integrations/swiggy" element={<SwiggyIntegrationPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```

### APPEND — `src/styles/globals.css`

Paste this entire block at the very bottom of the existing stylesheet. Do not remove Modules 1–3 styles.

```css
/* MODULE 4 — Swiggy account integration */
.swiggy-page { padding-block: 39px 88px; max-width: 1120px; }
.swiggy-page-heading { display: flex; align-items: center; justify-content: space-between; gap: 28px; margin-bottom: 22px; }
.swiggy-page-heading h1 { margin: 9px 0 9px; color: #24252b; font: 850 clamp(32px, 4vw, 48px)/1.07 'Manrope', sans-serif; letter-spacing: -2px; }
.swiggy-page-heading h1 span { color: var(--orange); }
.swiggy-page-heading p { max-width: 660px; margin: 0; color: #777982; font-size: 13px; line-height: 1.7; }
.swiggy-brand-mark { display: grid; grid-template-columns: 17px auto; align-items: center; column-gap: 8px; padding: 13px 17px; border: 1px solid #f2e5de; border-radius: 13px; background: #fffaf7; color: #28282e; }
.swiggy-brand-mark strong { font: 850 17px 'Manrope', sans-serif; }
.swiggy-brand-mark small { grid-column: 2; color: #9a8a83; font-size: 7px; font-weight: 850; letter-spacing: .16em; }
.swiggy-brand-dot { width: 13px; height: 13px; border-radius: 50%; background: #fc8019; box-shadow: 0 0 0 5px #fff0e6; }
.swiggy-trust-banner { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 21px; padding: 15px 17px; border: 1px solid #e1efe7; border-radius: 13px; background: #f5fbf7; color: #258454; }
.swiggy-trust-banner > svg { flex: 0 0 auto; margin-top: 1px; }
.swiggy-trust-banner strong { color: #2b6847; font: 800 12px 'Manrope', sans-serif; }
.swiggy-trust-banner p { margin: 4px 0 0; color: #688b76; font-size: 10px; line-height: 1.65; }
.swiggy-notice { display: flex; align-items: flex-start; gap: 9px; margin: 0 0 17px; padding: 12px 14px; border-radius: 11px; }
.swiggy-notice.success { color: #21794b; background: #edf8f1; }
.swiggy-notice.error { color: #aa4539; background: #fff1ef; }
.swiggy-notice.info { color: #78602b; background: #fff8e9; }
.swiggy-notice > span { flex: 0 0 auto; margin-top: 1px; }
.swiggy-notice p { flex: 1; margin: 0; font-size: 10px; line-height: 1.65; }
.swiggy-notice button { border: 0; background: transparent; color: inherit; font-size: 20px; line-height: 1; cursor: pointer; }
.swiggy-connect-card { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(230px, .75fr); gap: 30px; padding: 34px; border: 1px solid #eee6e1; border-radius: 20px; background: white; box-shadow: 0 18px 50px rgba(48, 34, 24, .045); }
.swiggy-connect-icon { display: grid; place-items: center; width: 50px; height: 50px; margin-bottom: 20px; border-radius: 15px; background: #fff1e9; color: #ec641f; }
.swiggy-connect-copy h2 { max-width: 580px; margin: 8px 0 10px; color: #28282f; font: 850 clamp(23px, 3vw, 34px)/1.15 'Manrope', sans-serif; letter-spacing: -1.2px; }
.swiggy-connect-copy > p { max-width: 610px; margin: 0; color: #777982; font-size: 11px; line-height: 1.75; }
.swiggy-connect-copy ul { display: grid; gap: 11px; margin: 20px 0 23px; padding: 0; list-style: none; }
.swiggy-connect-copy li { display: flex; align-items: center; gap: 8px; color: #54565e; font-size: 10px; font-weight: 700; }
.swiggy-connect-copy li svg { color: #26965c; }
.swiggy-connect-cta { min-height: 44px; gap: 9px; }
.swiggy-config-note { display: flex; align-items: flex-start; gap: 7px; margin-top: 13px !important; color: #987345 !important; font-size: 9px !important; }
.swiggy-config-note svg { flex: 0 0 auto; margin-top: 2px; }
.swiggy-connect-side { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; min-height: 270px; padding: 26px; border-radius: 16px; background: linear-gradient(145deg, #fff5ee, #fffaf6); }
.swiggy-side-icon { display: grid; place-items: center; width: 58px; height: 58px; margin-bottom: 17px; border-radius: 18px; background: white; color: #ed681e; box-shadow: 0 8px 24px rgba(122, 68, 34, .08); }
.swiggy-connect-side > strong { max-width: 220px; color: #343238; font: 850 18px/1.3 'Manrope', sans-serif; }
.swiggy-connect-side > span { margin-top: 9px; color: #8f8178; font-size: 9px; }
.swiggy-side-line { width: 100%; height: 1px; margin: 24px 0 15px; background: #f0dfd4; }
.swiggy-connect-side .swiggy-side-small { margin: 0; color: #a1958e; font-size: 8px; line-height: 1.7; }
.swiggy-loading { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 180px; color: #83848b; font-size: 11px; }
.spin { animation: swiggy-spin .9s linear infinite; }
@keyframes swiggy-spin { to { transform: rotate(360deg); } }
.swiggy-connected-bar { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin-bottom: 17px; padding: 14px 17px; border: 1px solid #e5efe8; border-radius: 13px; background: #fbfefc; }
.swiggy-connected-status { display: flex; align-items: center; gap: 10px; }
.connected-indicator { width: 10px; height: 10px; border-radius: 50%; background: #28a064; box-shadow: 0 0 0 4px #e5f5eb; }
.swiggy-connected-status div { display: grid; gap: 3px; }
.swiggy-connected-status strong { color: #2f6548; font: 800 11px 'Manrope', sans-serif; }
.swiggy-connected-status small { color: #8b9b90; font-size: 8px; }
.swiggy-connected-actions { display: flex; flex-wrap: wrap; gap: 7px; }
.swiggy-connected-actions .button, .swiggy-panel-heading .button, .swiggy-orders-toolbar .button { min-height: 33px; padding: 0 11px; font-size: 9px; }
.button-danger-outline { display: inline-flex; align-items: center; justify-content: center; gap: 7px; border: 1px solid #f0d9d5; border-radius: 9px; background: white; color: #b34c41; font-size: 9px; font-weight: 800; cursor: pointer; }
.button-danger-outline:hover { background: #fff4f2; }
.swiggy-order-panel { margin-top: 18px; padding: 24px; border: 1px solid #eee8e3; border-radius: 17px; background: white; }
.swiggy-panel-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 21px; }
.swiggy-panel-heading h2 { margin: 5px 0 5px; color: #2e2e34; font: 850 23px 'Manrope', sans-serif; letter-spacing: -.8px; }
.swiggy-panel-heading p { margin: 0; color: #92939a; font-size: 9px; }
.swiggy-address-picker { display: grid; grid-template-columns: minmax(0, 1fr) minmax(230px, .9fr) auto; align-items: center; gap: 12px; padding: 14px; border: 1px solid #f0ece8; border-radius: 12px; background: #fdfcfa; }
.swiggy-address-label { display: flex; align-items: flex-start; gap: 9px; color: #e36629; }
.swiggy-address-label > div { display: grid; gap: 4px; }
.swiggy-address-label strong { color: #47474e; font-size: 10px; }
.swiggy-address-label small { max-width: 330px; color: #9b9ba1; font-size: 8px; line-height: 1.55; }
.swiggy-address-picker select { width: 100%; min-width: 0; min-height: 37px; padding: 0 10px; border: 1px solid #e9e3de; border-radius: 8px; background: white; color: #575860; font: 650 9px 'DM Sans', sans-serif; }
.swiggy-address-picker .button { min-height: 35px; padding: 0 10px; font-size: 8px; white-space: nowrap; }
.swiggy-load-more { display: block; margin: 10px 0 0 auto; border: 0; background: transparent; color: #de6128; font-size: 9px; font-weight: 800; cursor: pointer; }
.swiggy-selected-address { display: flex; align-items: flex-start; gap: 6px; margin-top: 10px; color: #2d8a56; font-size: 8px; line-height: 1.6; }
.swiggy-selected-address svg { flex: 0 0 auto; margin-top: 1px; }
.swiggy-history-note { margin-top: 8px; color: #9a8d82; font-size: 8px; line-height: 1.6; }
.swiggy-orders-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 23px; padding-bottom: 12px; border-bottom: 1px solid #f1eeeb; }
.swiggy-tabs { display: flex; gap: 5px; padding: 4px; border-radius: 10px; background: #f6f4f2; }
.swiggy-tabs button { min-height: 31px; padding: 0 13px; border: 0; border-radius: 7px; background: transparent; color: #87878e; font: 750 9px 'DM Sans', sans-serif; cursor: pointer; }
.swiggy-tabs button.active { background: white; color: #d9561e; box-shadow: 0 2px 7px rgba(45, 30, 20, .07); }
.swiggy-orders-list { display: grid; }
.swiggy-order-card { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; align-items: center; gap: 13px; padding: 16px 4px; border-bottom: 1px solid #f2efec; }
.swiggy-order-card:last-child { border-bottom: 0; }
.swiggy-order-icon { display: grid; place-items: center; width: 41px; height: 41px; border-radius: 12px; background: #fff2e9; color: #e56b2b; }
.swiggy-order-main { min-width: 0; }
.swiggy-order-title { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.swiggy-order-title > strong { color: #37373d; font: 800 11px 'Manrope', sans-serif; }
.order-status { display: inline-flex; padding: 4px 7px; border-radius: 6px; background: #f3f1ef; color: #7c7d84; font-size: 7px; font-weight: 850; text-transform: capitalize; }
.order-status.active { background: #e9f7ef; color: #27844e; }
.swiggy-order-main > p { margin: 5px 0 7px; color: #85868d; font-size: 8px; overflow-wrap: anywhere; }
.swiggy-order-meta { display: flex; flex-wrap: wrap; gap: 12px; }
.swiggy-order-meta span, .swiggy-detail-meta span { display: inline-flex; align-items: center; gap: 5px; color: #9a9ba1; font-size: 8px; }
.swiggy-order-end { display: grid; justify-items: end; gap: 8px; }
.swiggy-order-end > strong { color: #414149; font: 850 12px 'Manrope', sans-serif; }
.swiggy-order-end > button { display: inline-flex; align-items: center; gap: 4px; padding: 0; border: 0; background: transparent; color: #df6129; font-size: 8px; font-weight: 850; cursor: pointer; }
.swiggy-empty { display: grid; justify-items: center; gap: 8px; min-height: 180px; padding: 30px 15px; text-align: center; color: #aaa4a0; }
.swiggy-empty > svg { color: #e5a27d; }
.swiggy-empty strong { color: #595960; font: 800 12px 'Manrope', sans-serif; }
.swiggy-empty p { max-width: 390px; margin: 0; color: #9999a0; font-size: 9px; line-height: 1.65; }
.swiggy-contribution-card { margin-top: 17px; padding: 21px 23px; border: 1px solid #eee8e3; border-radius: 16px; background: #fffdfa; }
.swiggy-contribution-heading { display: flex; align-items: flex-start; gap: 12px; }
.swiggy-contribution-icon { display: grid; place-items: center; flex: 0 0 auto; width: 39px; height: 39px; border-radius: 11px; background: #fff0e6; color: #e56828; }
.swiggy-contribution-heading h3 { margin: 5px 0 5px; color: #3f3e44; font: 850 15px 'Manrope', sans-serif; }
.swiggy-contribution-heading p { margin: 0; color: #909097; font-size: 9px; line-height: 1.6; }
.swiggy-consent-row { display: flex; align-items: center; justify-content: space-between; gap: 13px; margin-top: 17px; padding-top: 15px; border-top: 1px solid #f0ece7; }
.swiggy-consent-row > div { display: grid; gap: 5px; }
.swiggy-consent-row strong { color: #54545c; font-size: 9px; }
.swiggy-consent-row small { color: #98989e; font-size: 8px; line-height: 1.55; }
.swiggy-toggle { position: relative; display: inline-flex; flex: 0 0 auto; width: 42px; height: 24px; }
.swiggy-toggle input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.swiggy-toggle span { position: absolute; inset: 0; border-radius: 30px; background: #d9d8d6; cursor: pointer; transition: background .2s ease; }
.swiggy-toggle span::before { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: white; content: ''; transition: transform .2s ease; box-shadow: 0 1px 3px rgba(0,0,0,.15); }
.swiggy-toggle input:checked + span { background: #26975c; }
.swiggy-toggle input:checked + span::before { transform: translateX(18px); }
.swiggy-toggle input:focus-visible + span { outline: 3px solid rgba(38,151,92,.24); outline-offset: 2px; }
.swiggy-sync-row { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin-top: 12px; padding: 13px; border-radius: 10px; background: #f7f5f2; }
.swiggy-sync-row p { max-width: 680px; margin: 0; color: #85858c; font-size: 8px; line-height: 1.7; }
.swiggy-sync-row .button { min-height: 35px; padding-inline: 12px; font-size: 8px; white-space: nowrap; }
.swiggy-footer-note { display: flex; align-items: flex-start; gap: 6px; margin: 17px 2px 0; color: #a09fa5; font-size: 8px; line-height: 1.7; }
.swiggy-footer-note svg { flex: 0 0 auto; margin-top: 1px; }
.swiggy-modal-backdrop { position: fixed; z-index: 100; inset: 0; display: grid; place-items: center; padding: 20px; background: rgba(25, 24, 24, .48); backdrop-filter: blur(4px); }
.swiggy-modal { width: min(100%, 580px); max-height: min(88vh, 800px); overflow: auto; padding: 24px; border: 1px solid #eee7e1; border-radius: 17px; background: white; box-shadow: 0 24px 80px rgba(0,0,0,.17); }
.swiggy-modal-loading { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 140px; color: #83848b; font-size: 11px; }
.swiggy-modal-heading { display: flex; justify-content: space-between; gap: 14px; }
.swiggy-modal-heading h2 { margin: 5px 0 4px; color: #35353b; font: 850 21px 'Manrope', sans-serif; }
.swiggy-modal-heading p { margin: 0; color: #9a9aa1; font-size: 8px; }
.swiggy-modal-heading > button { width: 31px; height: 31px; border: 1px solid #eee9e4; border-radius: 8px; background: white; color: #777; font-size: 20px; cursor: pointer; }
.swiggy-detail-meta { display: flex; align-items: center; gap: 12px; margin: 17px 0 21px; }
.swiggy-modal h3 { margin: 0 0 11px; color: #4b4b52; font: 800 11px 'Manrope', sans-serif; }
.swiggy-detail-items { display: grid; gap: 10px; padding-bottom: 15px; border-bottom: 1px solid #f0ece8; }
.swiggy-detail-items > div { display: flex; align-items: flex-start; justify-content: space-between; gap: 15px; }
.swiggy-detail-items > div > div { display: grid; gap: 4px; }
.swiggy-detail-items strong { color: #4c4c53; font-size: 9px; }
.swiggy-detail-items small { color: #9999a0; font-size: 8px; line-height: 1.5; }
.swiggy-detail-items > div > span { color: #4c4c53; font-size: 9px; font-weight: 800; white-space: nowrap; }
.swiggy-charge-list { display: grid; gap: 9px; margin-top: 14px; }
.swiggy-charge-list > div { display: flex; justify-content: space-between; gap: 12px; color: #888990; font-size: 8px; }
.swiggy-charge-list strong { color: #55565d; font-size: 9px; }
.swiggy-charge-list .swiggy-grand-total { margin-top: 3px; padding-top: 12px; border-top: 1px solid #eee9e4; color: #44454b; font-size: 10px; font-weight: 850; }
.swiggy-grand-total strong { color: #d95a25; font: 850 15px 'Manrope', sans-serif; }
.swiggy-payment-info, .swiggy-delivery-info, .swiggy-private-note { display: flex; align-items: flex-start; gap: 7px; margin: 13px 0 0; color: #86868e; font-size: 8px; line-height: 1.65; }
.swiggy-private-note { color: #378455; }
.swiggy-payment-info svg, .swiggy-delivery-info svg, .swiggy-private-note svg { flex: 0 0 auto; margin-top: 1px; }
@media (max-width: 900px) {
  .swiggy-address-picker { grid-template-columns: 1fr minmax(220px, .9fr); }
  .swiggy-address-picker .button { grid-column: 2; justify-self: start; }
}
@media (max-width: 680px) {
  .swiggy-page { padding-block: 25px 70px; }
  .swiggy-page-heading { align-items: flex-start; gap: 12px; }
  .swiggy-page-heading h1 { font-size: 33px; letter-spacing: -1.5px; }
  .swiggy-page-heading p { font-size: 10px; }
  .swiggy-brand-mark { padding: 10px; }
  .swiggy-brand-mark strong { font-size: 13px; }
  .swiggy-connect-card { grid-template-columns: 1fr; gap: 17px; padding: 21px; }
  .swiggy-connect-side { min-height: auto; padding: 19px; }
  .swiggy-side-line { margin: 15px 0 10px; }
  .swiggy-connected-bar { align-items: flex-start; flex-direction: column; }
  .swiggy-connected-actions { width: 100%; }
  .swiggy-order-panel { padding: 16px 12px; }
  .swiggy-panel-heading { align-items: flex-start; flex-direction: column; }
  .swiggy-address-picker { grid-template-columns: 1fr; }
  .swiggy-address-picker .button { grid-column: auto; }
  .swiggy-orders-toolbar { align-items: flex-start; flex-direction: column; }
  .swiggy-order-card { grid-template-columns: 34px minmax(0, 1fr); gap: 9px; }
  .swiggy-order-icon { width: 34px; height: 34px; }
  .swiggy-order-end { grid-column: 2; display: flex; align-items: center; justify-content: space-between; justify-items: stretch; padding-top: 2px; }
  .swiggy-contribution-card { padding: 17px 14px; }
  .swiggy-sync-row { align-items: stretch; flex-direction: column; }
  .swiggy-modal { padding: 18px; }
}
@media (prefers-reduced-motion: reduce) {
  .spin { animation: none; }
  .swiggy-toggle span, .swiggy-toggle span::before { transition: none; }
}
```

## 3. Append to root `README.md`

```md
## Module 4 — Swiggy Integration

Module 4 adds per-student Swiggy Food connection using delegated OAuth 2.1 + PKCE, encrypted token storage, saved-address selection, personal order history, order details, CSV export, and an explicitly opt-in/manual campus-food signal contribution flow.

Live Swiggy access remains gated until Swiggy Builders Club enables the selected environment and allowlists the exact callback URI. See `docs/MODULE-4-COPY-PASTE.md` for complete setup. CampusLoop does not fabricate order history.
```

## 4. Append to `backend/README.md`

```md
## Swiggy Integration (Module 4)

Configure `SWIGGY_MCP_BASE_URL`, `SWIGGY_CLIENT_ID`, `SWIGGY_REDIRECT_URI`, and `SWIGGY_TOKEN_ENCRYPTION_KEY` in `backend/.env` after Swiggy onboarding / callback allowlisting. Run `npm run register:swiggy` from this folder to register the OAuth client against the selected Swiggy MCP environment, then copy the printed client ID into `.env`. Swiggy tokens are stored per CampusLoop user and encrypted at rest.
```

## 5. Install / environment setup

Run installs from the existing repo root and backend folder:

```bash
npm install
cd backend
npm install
cd ..
```

Create or update `backend/.env` using the existing `backend/.env.example`. Do not overwrite your existing MongoDB URI, JWT secret or client origin. Add these Swiggy values:

```dotenv
SWIGGY_MCP_BASE_URL=https://mcp-staging.swiggy.com
SWIGGY_CLIENT_ID=
SWIGGY_REDIRECT_URI=http://localhost:4000/api/swiggy/callback
SWIGGY_TOKEN_ENCRYPTION_KEY=
```

Generate a 32-byte base64 encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Paste the output into `SWIGGY_TOKEN_ENCRYPTION_KEY`. Keep `backend/.env` private and out of Git.

### Register the OAuth client

After the callback URI is allowed for the selected Swiggy environment, run:

```bash
npm --prefix backend run register:swiggy
```

Copy the printed `SWIGGY_CLIENT_ID` into `backend/.env` and restart the backend. For production, use the exact HTTPS callback URL approved by Swiggy, then register the client for that exact URL. If the staging/production environment rejects registration or redirects, complete Swiggy Builders Club access onboarding first; do not work around its allowlist.

## 6. Start the app

```bash
docker compose up -d mongo
npm run dev:api
```

Open a second terminal:

```bash
npm run dev
```

Open `http://localhost:5173`, sign in to CampusLoop, then select **Connect Swiggy**. The student enters phone/OTP only on Swiggy’s hosted page—not in CampusLoop.

## 7. How the user flow works

1. A signed-in student opens `/integrations/swiggy`.
2. CampusLoop creates a one-time state and PKCE verifier/challenge on the server.
3. The browser navigates to Swiggy’s hosted authorization page.
4. Swiggy redirects to `/api/swiggy/callback`; the backend validates state, exchanges the code and encrypts tokens.
5. CampusLoop retrieves the student’s saved delivery addresses. A single address can be preselected; multiple addresses require an explicit user choice.
6. CampusLoop loads recent/active orders using Swiggy `get_food_orders` and opens read-only detail with `get_food_order_details`.
7. The student can export the orders currently shown to a CSV file.
8. Campus contribution is optional, off by default and only synced when the student enables consent and presses the manual sync button.

**Order-history behaviour:** Swiggy requires an `addressId` argument for `get_food_orders`, but its documented order list spans all saved addresses; the selected address is not a history filter. The tool returns at most 15 orders per request.

## 8. Data handling

- Personal order history is fetched on demand and returned only to that signed-in student. CampusLoop does not persist raw order history.
- Access/refresh tokens and temporary PKCE verifier are encrypted using AES-256-GCM in MongoDB.
- Saved address phone numbers are deliberately omitted from CampusLoop’s address response.
- Campus contribution starts disabled. A manual sync stores a pseudonymous contributor key, HMAC order-line fingerprint, restaurant name, dish name, quantity, meal-period bucket and India-local date only.
- Raw order IDs, order totals, payment details, delivery addresses, phone numbers and full order payloads are not stored in the contribution collection.
- Turning off consent deletes that contributor’s saved signals. Disconnect also deletes those signals.
- Module 7 must apply a minimum distinct-contributor threshold before showing campus aggregates.

## 9. API routes added

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/swiggy/status` | Integration configuration and connection status |
| POST | `/api/swiggy/connect/start` | Start delegated OAuth + PKCE |
| GET | `/api/swiggy/callback` | Validate OAuth state and exchange the code |
| GET | `/api/swiggy/addresses?page=1` | Fetch saved addresses, page size 10 |
| POST | `/api/swiggy/addresses/select` | Validate and save the chosen address |
| GET | `/api/swiggy/orders?activeOnly=false&orderCount=15` | Retrieve recent or active food orders |
| GET | `/api/swiggy/orders/:orderId` | Retrieve read-only order details |
| PATCH | `/api/swiggy/contribution/consent` | Enable or revoke campus contribution |
| POST | `/api/swiggy/contribution/sync` | Manually sync minimized pseudonymous signals |
| POST | `/api/swiggy/disconnect` | Revoke and remove the connection |

## 10. Test checklist

- [ ] With blank Swiggy settings, page reports live setup is incomplete and displays no fake order history.
- [ ] A logged-out user is redirected to CampusLoop login before connecting.
- [ ] OAuth state is one-time and expired state cannot connect an account.
- [ ] One saved address is handled; several addresses require explicit selection.
- [ ] Recent orders return no more than 15 live records.
- [ ] Active tab sends `activeOnly=true`.
- [ ] Order detail is loaded on demand.
- [ ] CSV downloads the currently shown list.
- [ ] Contribution is disabled by default.
- [ ] Sync is blocked until consent is enabled.
- [ ] Revoking consent removes that contributor’s signals.
- [ ] Disconnect revokes the session where Swiggy is reachable and clears local tokens/signals.

## 11. Typecheck and build

```bash
npm run typecheck
npm run build
npm run typecheck:api
npm run build:api
```

## 12. Git checkpoint

```bash
git status
git add .
git commit -m "module 4: Swiggy integration"
git push
```

## Scope boundary

Module 4 covers student-owned Swiggy Food order history and read-only order details. It does not implement a restaurant-owner/Seller dashboard, payment, placing orders, cancellation or guarantee Swiggy production approval. Those require separate partner access and specific approved workflows.
