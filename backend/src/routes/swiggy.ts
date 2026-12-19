import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { SwiggyConnection } from '../models/SwiggyConnection.js';
import { SwiggyOAuthAttempt } from '../models/SwiggyOAuthAttempt.js';
import { CampusFoodSignal } from '../models/CampusFoodSignal.js';
import { encryptSecret, decryptSecret } from '../utils/secretBox.js';
import { createOAuthState, createPkcePair, hashOAuthState, pseudonymousContributorKey, sourceFingerprint } from '../utils/swiggyCrypto.js';
import { campusAnalyticsKey, analyticsKeyIsValid } from '../utils/analyticsCrypto.js';
import { parseAllowedOrigins } from '../config/security.js';
import { callSwiggyForUser, exchangeAuthorizationCode, getSwiggyMcpBaseUrl, revokeSwiggySession, swiggyIntegrationConfigured } from '../services/swiggyMcp.js';

const router = Router();

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { handler(req, res, next).catch(next); };
}

function frontendRedirect(params: Record<string, string>) {
  // CLIENT_ORIGIN may be a comma-separated allowlist; the first entry is the primary site.
  const [origin] = parseAllowedOrigins(process.env.CLIENT_ORIGIN);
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
  // A saved selection is kept even when it is not on this page; it was verified when it was chosen.
  let selectedAddressId: string | null = connection.selectedAddressId || null;
  if (!selectedAddressId && total === 1 && addresses.length === 1) {
    selectedAddressId = String(addresses[0].id);
    connection.selectedAddressId = selectedAddressId;
    await connection.save();
  }

  // Phone numbers are deliberately omitted; the student only needs the saved address labels.
  res.json({
    addresses: addresses.map((address: any) => ({ id: String(address.id), addressLine: address.addressLine, addressCategory: address.addressCategory, addressTag: address.addressTag })),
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
  if (!addresses.some((address: any) => String(address.id) === addressId)) {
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
  if (enabled && !analyticsKeyIsValid()) { res.status(503).json({ message: 'Campus analytics is not configured yet. Add a valid base64-encoded 32-byte ANALYTICS_HMAC_KEY to backend/.env before enabling contribution.' }); return; }
  const connection = await SwiggyConnection.findOne({ userId: req.user!._id });
  if (!connection) { res.status(409).json({ message: 'Connect your Swiggy account first.' }); return; }
  connection.analyticsConsent = enabled;
  await connection.save();
  if (!enabled && process.env.SWIGGY_TOKEN_ENCRYPTION_KEY) {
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
  if (!analyticsKeyIsValid()) { res.status(503).json({ message: 'Campus analytics is not configured yet. Add a valid base64-encoded 32-byte ANALYTICS_HMAC_KEY to backend/.env before syncing.' }); return; }

  const userId = req.user!._id.toString();
  const contributorKey = pseudonymousContributorKey(userId);
  const campusKey = campusAnalyticsKey(req.user!.college, req.user!.campusLocation);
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
        { $setOnInsert: { contributorKey, sourceFingerprint: fingerprint, restaurantName, dishName, quantity, mealPeriod: time.mealPeriod, dateBucket: time.dateBucket }, $set: { campusKey } },
        { upsert: true },
      );
      if (write.upsertedCount) insertedSignals += 1;
    }
  }

  connection.set('lastContributionSyncAt', new Date());
  await connection.save();
  res.json({ ordersReviewed: orders.length, newSignals: insertedSignals, message: 'Sync complete. Only pseudonymous campus-scoped dish, restaurant, quantity, meal-period and day-level signals were retained.' });
}));

router.post('/disconnect', asyncRoute(async (req, res) => {
  const userId = req.user!._id.toString();
  await revokeSwiggySession(userId);
  await SwiggyOAuthAttempt.deleteMany({ userId });
  if (process.env.SWIGGY_TOKEN_ENCRYPTION_KEY) {
    await CampusFoodSignal.deleteMany({ contributorKey: pseudonymousContributorKey(userId) });
  }
  res.json({ connected: false, message: 'Swiggy disconnected from CampusLoop.' });
}));

export default router;
