# CampusLoop — Module 7: Campus Intelligence

This is the copy-paste implementation guide for **your existing CampusLoop repository**. Do not create a new project or GitHub repository. Apply the files below at the exact paths shown.

## What Module 7 adds

- Campus-scoped insights dashboard for students, administrators and restaurant partners.
- Optional CampusLoop discovery-activity consent, separate from Swiggy purchase-signal consent.
- Aggregated Swiggy dish-line signals, cuisine/meal-period/budget filter interest and Local Gems votes.
- Privacy suppression for every aggregate group below five distinct contributors.
- A directional heuristic indicator, not a trained demand-forecast model.
- Admin and partner protected routes.
- Recharts visualizations.

## Before changing files

Commit your previous module first:

```bash
git add .
git commit -m "module 6 completed"
git push
```

## CREATE files


### CREATE — `backend/src/models/CampusAnalyticsConsent.ts`

Copy the complete contents below into this exact file.

```typescript
import { Schema, model, models } from 'mongoose';

const campusAnalyticsConsentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    enabled: { type: Boolean, default: false, index: true },
    enabledAt: { type: Date, default: null },
    disabledAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const CampusAnalyticsConsent = models.CampusAnalyticsConsent || model('CampusAnalyticsConsent', campusAnalyticsConsentSchema);
```


### CREATE — `backend/src/models/CampusActivityEvent.ts`

Copy the complete contents below into this exact file.

```typescript
import { Schema, model, models } from 'mongoose';

const campusActivityEventSchema = new Schema(
  {
    // Both identifiers are keyed HMACs. No user ID, email or free-text search is retained.
    campusKey: { type: String, required: true, index: true },
    contributorKey: { type: String, required: true, index: true },
    eventFingerprint: { type: String, required: true, unique: true },
    eventType: { type: String, enum: ['meal_period_view', 'filter_selection', 'restaurant_view'], required: true },
    dimensionType: { type: String, enum: ['meal_period', 'cuisine', 'budget_bucket', 'restaurant'], required: true },
    dimensionValue: { type: String, required: true, maxlength: 80 },
    dateBucket: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  },
  { timestamps: true },
);

campusActivityEventSchema.index({ campusKey: 1, dateBucket: 1, dimensionType: 1, dimensionValue: 1 });
export const CampusActivityEvent = models.CampusActivityEvent || model('CampusActivityEvent', campusActivityEventSchema);
```


### CREATE — `backend/src/utils/analyticsCrypto.ts`

Copy the complete contents below into this exact file.

```typescript
import { createHmac } from 'node:crypto';

function analyticsKey() {
  const raw = process.env.ANALYTICS_HMAC_KEY;
  if (!raw) throw new Error('ANALYTICS_HMAC_KEY is not configured.');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('ANALYTICS_HMAC_KEY must decode to exactly 32 bytes.');
  return key;
}

export function analyticsKeyIsValid() {
  try { analyticsKey(); return true; } catch { return false; }
}

function normalizeCampusPart(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export function campusAnalyticsKey(college: string, campusLocation: string) {
  const scope = `${normalizeCampusPart(college)}|${normalizeCampusPart(campusLocation)}`;
  return createHmac('sha256', analyticsKey()).update(`campusloop-campus:${scope}`).digest('hex');
}

export function activityContributorKey(userId: string) {
  return createHmac('sha256', analyticsKey()).update(`campusloop-activity-contributor:${userId}`).digest('hex');
}

export function activityEventFingerprint(userId: string, eventType: string, dimensionType: string, dimensionValue: string, dateBucket: string, timeWindow: number) {
  return createHmac('sha256', analyticsKey())
    .update(`campusloop-activity-event:${userId}:${eventType}:${dimensionType}:${dimensionValue}:${dateBucket}:${timeWindow}`)
    .digest('hex');
}
```


### CREATE — `backend/src/services/insightsMath.ts`

Copy the complete contents below into this exact file.

```typescript
export type Confidence = 'low' | 'medium' | 'high';

export function privacySafe(contributorCount: number, threshold = 5) {
  return Number.isFinite(contributorCount) && contributorCount >= threshold;
}

export function buildDirectionalForecast(recentUnits: number, previousUnits: number, contributorCount: number) {
  if (!privacySafe(contributorCount)) return null;
  const changePct = previousUnits > 0
    ? Math.round(((recentUnits - previousUnits) / previousUnits) * 100)
    : recentUnits > 0 ? 100 : 0;
  const direction = changePct > 10 ? 'increasing' : changePct < -10 ? 'decreasing' : 'steady';
  const confidence: Confidence = contributorCount >= 20 ? 'high' : contributorCount >= 10 ? 'medium' : 'low';
  return {
    direction,
    changePct,
    confidence,
    contributorCount,
    method: 'directional-heuristic',
    disclaimer: 'This is a directional estimate from consented historical signals, not a guaranteed order forecast.',
  };
}
```


### CREATE — `backend/src/routes/insights.ts`

Copy the complete contents below into this exact file.

```typescript
import { Router, type Request, type Response, type NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/requireAuth.js';
import { User } from '../models/User.js';
import { CampusFoodSignal } from '../models/CampusFoodSignal.js';
import { CampusAnalyticsConsent } from '../models/CampusAnalyticsConsent.js';
import { CampusActivityEvent } from '../models/CampusActivityEvent.js';
import { RestaurantSuggestion } from '../models/RestaurantSuggestion.js';
import { RestaurantVote } from '../models/RestaurantVote.js';
import { campusAnalyticsKey, activityContributorKey, activityEventFingerprint, analyticsKeyIsValid } from '../utils/analyticsCrypto.js';
import { buildDirectionalForecast, privacySafe } from '../services/insightsMath.js';

const router = Router();
const activityLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many activity events. Please try again later.' } });
const MIN_CONTRIBUTORS = 5;

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => { handler(req, res, next).catch(next); };
}

function indiaDateBucket(date: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function daysAgoBucket(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return indiaDateBucket(date);
}

function validDimension(eventType: string, dimensionType: string, value: string) {
  const valueOk = /^[a-z0-9][a-z0-9 _-]{0,79}$/i.test(value);
  if (!valueOk) return false;
  if (eventType === 'meal_period_view') return dimensionType === 'meal_period' && ['breakfast', 'lunch', 'snacks', 'dinner'].includes(value);
  if (eventType === 'filter_selection') {
    if (dimensionType === 'budget_bucket') return ['under_100', '100_150', '150_200', 'over_200'].includes(value);
    return dimensionType === 'cuisine';
  }
  if (eventType === 'restaurant_view') return dimensionType === 'restaurant';
  return false;
}

router.use(requireAuth);

router.get('/consent', asyncRoute(async (req, res) => {
  const consent = await CampusAnalyticsConsent.findOne({ userId: req.user!._id }).lean();
  res.json({ enabled: Boolean(consent?.enabled), updatedAt: consent?.updatedAt ?? null, privacyThreshold: MIN_CONTRIBUTORS });
}));

router.patch('/consent', asyncRoute(async (req, res) => {
  const enabled = req.body?.enabled;
  if (typeof enabled !== 'boolean') { res.status(400).json({ message: 'Consent must be true or false.' }); return; }
  if (enabled && !analyticsKeyIsValid()) {
    res.status(503).json({ message: 'Campus analytics consent is not available until ANALYTICS_HMAC_KEY is configured as a valid base64-encoded 32-byte key.' }); return;
  }
  const now = new Date();
  await CampusAnalyticsConsent.findOneAndUpdate(
    { userId: req.user!._id },
    { $set: { enabled, enabledAt: enabled ? now : null, disabledAt: enabled ? null : now } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  if (!enabled) await CampusActivityEvent.deleteMany({ contributorKey: activityContributorKey(req.user!._id.toString()) });
  res.json({ enabled, message: enabled ? 'Campus activity contribution enabled. Only approved food-discovery categories will be aggregated.' : 'Campus activity contribution disabled and your contributed discovery events were deleted.' });
}));

// This endpoint stores only an allow-listed food dimension, never free-text search terms.
router.post('/events', activityLimiter, asyncRoute(async (req, res) => {
  const consent = await CampusAnalyticsConsent.findOne({ userId: req.user!._id, enabled: true }).lean();
  if (!consent) { res.json({ recorded: false, reason: 'consent-disabled' }); return; }

  const eventType = String(req.body?.eventType ?? '');
  const dimensionType = String(req.body?.dimensionType ?? '');
  const dimensionValue = String(req.body?.dimensionValue ?? '').trim().toLowerCase().slice(0, 80);
  if (!validDimension(eventType, dimensionType, dimensionValue)) {
    res.status(400).json({ message: 'Unsupported analytics event. Raw search text is not accepted.' }); return;
  }

  const userId = req.user!._id.toString();
  const dateBucket = indiaDateBucket(new Date());
  const timeWindow = Math.floor(Date.now() / (5 * 60 * 1000));
  const [campusKey, contributorKey] = [
    campusAnalyticsKey(req.user!.college, req.user!.campusLocation),
    activityContributorKey(userId),
  ];
  const eventFingerprint = activityEventFingerprint(userId, eventType, dimensionType, dimensionValue, dateBucket, timeWindow);
  const write = await CampusActivityEvent.updateOne(
    { eventFingerprint },
    { $setOnInsert: { campusKey, contributorKey, eventFingerprint, eventType, dimensionType, dimensionValue, dateBucket } },
    { upsert: true },
  );
  res.json({ recorded: Boolean(write.upsertedCount), reason: write.upsertedCount ? 'stored' : 'deduplicated' });
}));

router.get('/overview', asyncRoute(async (req, res) => {
  if (!analyticsKeyIsValid()) { res.status(503).json({ message: 'Campus analytics needs ANALYTICS_HMAC_KEY configured as a valid base64-encoded 32-byte key.' }); return; }
  let days = Number(req.query.days ?? 30);
  if (![7, 30].includes(days)) days = 30;
  const user = req.user!;
  const campusKey = campusAnalyticsKey(user.college, user.campusLocation);
  const start = daysAgoBucket(days - 1);
  const fourteenDayStart = daysAgoBucket(13);
  const baseSignalMatch = { campusKey, dateBucket: { $gte: start } };
  const baseActivityMatch = { campusKey, dateBucket: { $gte: start } };

  const [registeredStudents, signalContributors, activityContributors, dishGroups, restaurantGroups, mealGroups, dailyGroups, cuisineGroups, budgetGroups, gemDocs] = await Promise.all([
    User.countDocuments({ college: user.college, campusLocation: user.campusLocation, role: 'student' }),
    CampusFoodSignal.distinct('contributorKey', baseSignalMatch),
    CampusActivityEvent.distinct('contributorKey', baseActivityMatch),
    CampusFoodSignal.aggregate([
      { $match: baseSignalMatch },
      { $group: { _id: { dishName: '$dishName', restaurantName: '$restaurantName' }, units: { $sum: '$quantity' }, contributors: { $addToSet: '$contributorKey' } } },
      { $project: { _id: 0, dishName: '$_id.dishName', restaurantName: '$_id.restaurantName', units: 1, contributorCount: { $size: '$contributors' } } },
      { $match: { contributorCount: { $gte: MIN_CONTRIBUTORS } } },
      { $sort: { contributorCount: -1, units: -1 } }, { $limit: 10 },
    ]),
    CampusFoodSignal.aggregate([
      { $match: baseSignalMatch },
      { $group: { _id: '$restaurantName', units: { $sum: '$quantity' }, contributors: { $addToSet: '$contributorKey' } } },
      { $project: { _id: 0, restaurantName: '$_id', units: 1, contributorCount: { $size: '$contributors' } } },
      { $match: { contributorCount: { $gte: MIN_CONTRIBUTORS } } },
      { $sort: { contributorCount: -1, units: -1 } }, { $limit: 10 },
    ]),
    CampusFoodSignal.aggregate([
      { $match: baseSignalMatch },
      { $group: { _id: '$mealPeriod', units: { $sum: '$quantity' }, contributors: { $addToSet: '$contributorKey' } } },
      { $project: { _id: 0, mealPeriod: '$_id', units: 1, contributorCount: { $size: '$contributors' } } },
      { $match: { contributorCount: { $gte: MIN_CONTRIBUTORS } } }, { $sort: { units: -1 } },
    ]),
    CampusFoodSignal.aggregate([
      { $match: { campusKey, dateBucket: { $gte: fourteenDayStart } } },
      { $group: { _id: '$dateBucket', units: { $sum: '$quantity' }, contributors: { $addToSet: '$contributorKey' } } },
      { $project: { _id: 0, date: '$_id', units: 1, contributorCount: { $size: '$contributors' } } },
      { $match: { contributorCount: { $gte: MIN_CONTRIBUTORS } } }, { $sort: { date: 1 } },
    ]),
    CampusActivityEvent.aggregate([
      { $match: { ...baseActivityMatch, dimensionType: 'cuisine' } },
      { $group: { _id: '$dimensionValue', events: { $sum: 1 }, contributors: { $addToSet: '$contributorKey' } } },
      { $project: { _id: 0, cuisine: '$_id', events: 1, contributorCount: { $size: '$contributors' } } },
      { $match: { contributorCount: { $gte: MIN_CONTRIBUTORS } } }, { $sort: { contributorCount: -1, events: -1 } }, { $limit: 8 },
    ]),
    CampusActivityEvent.aggregate([
      { $match: { ...baseActivityMatch, dimensionType: 'budget_bucket' } },
      { $group: { _id: '$dimensionValue', events: { $sum: 1 }, contributors: { $addToSet: '$contributorKey' } } },
      { $project: { _id: 0, budgetBucket: '$_id', events: 1, contributorCount: { $size: '$contributors' } } },
      { $match: { contributorCount: { $gte: MIN_CONTRIBUTORS } } }, { $sort: { events: -1 } },
    ]),
    RestaurantSuggestion.find({ college: user.college, campusLocation: user.campusLocation, isHidden: false, status: { $ne: 'not_proceeding' } })
      .select('_id name locality cuisines priceMin priceMax status').limit(50).lean(),
  ]);

  const activityCountsSafe = privacySafe(activityContributors.length, MIN_CONTRIBUTORS);
  const signalCountsSafe = privacySafe(signalContributors.length, MIN_CONTRIBUTORS);
  const gemRecords = gemDocs as any[];
  const gemIds = gemRecords.map((gem: any) => gem._id);
  const gemVoteGroups = gemIds.length ? await RestaurantVote.aggregate([
    { $match: { suggestion: { $in: gemIds } } },
    { $group: {
      _id: '$suggestion',
      supportCount: { $sum: { $cond: [{ $eq: ['$voteType', 'support'] }, 1, 0] } },
      wouldOrderCount: { $sum: { $cond: [{ $eq: ['$voteType', 'would_order'] }, 1, 0] } },
      contributors: { $addToSet: '$user' },
    } },
    { $project: { _id: 1, supportCount: 1, wouldOrderCount: 1, contributorCount: { $size: '$contributors' } } },
    { $match: { contributorCount: { $gte: MIN_CONTRIBUTORS } } },
    { $sort: { contributorCount: -1, wouldOrderCount: -1 } }, { $limit: 8 },
  ]) : [];
  const gemMap = new Map<string, any>(gemRecords.map((gem: any) => [String(gem._id), gem] as const));
  const localGems = gemVoteGroups.map((group: any) => {
    const gem = gemMap.get(String(group._id));
    return gem ? { id: String(gem._id), name: gem.name, locality: gem.locality, cuisines: gem.cuisines, priceMin: gem.priceMin, priceMax: gem.priceMax, status: gem.status, supportCount: group.supportCount, wouldOrderCount: group.wouldOrderCount, contributorCount: group.contributorCount } : null;
  }).filter(Boolean);

  const forecastPeriods = await CampusFoodSignal.aggregate([
    { $match: { campusKey, dateBucket: { $gte: fourteenDayStart } } },
    { $project: { period: { $cond: [{ $gte: ['$dateBucket', daysAgoBucket(6)] }, 'recent', 'previous'] }, contributorKey: 1, quantity: 1 } },
    { $group: { _id: { period: '$period', contributorKey: '$contributorKey' }, units: { $sum: '$quantity' } } },
    { $group: { _id: '$_id.period', units: { $sum: '$units' }, contributors: { $addToSet: '$_id.contributorKey' } } },
    { $project: { _id: 0, period: '$_id', units: 1, contributorCount: { $size: '$contributors' } } },
  ]);
  const recentPeriod = forecastPeriods.find((item: any) => item.period === 'recent');
  const previousPeriod = forecastPeriods.find((item: any) => item.period === 'previous');
  const forecastContributorCount = Math.min(recentPeriod?.contributorCount ?? 0, previousPeriod?.contributorCount ?? 0);
  const directionalForecast = buildDirectionalForecast(recentPeriod?.units ?? 0, previousPeriod?.units ?? 0, forecastContributorCount);

  res.json({
    rangeDays: days,
    campus: { college: user.college, campusLocation: user.campusLocation },
    privacy: { minimumDistinctContributors: MIN_CONTRIBUTORS, suppressedWhenBelowThreshold: true },
    metrics: {
      registeredStudents: privacySafe(registeredStudents) ? registeredStudents : null,
      registeredStudentsSuppressed: !privacySafe(registeredStudents),
      discoveryContributors: activityCountsSafe ? activityContributors.length : null,
      discoveryContributorsSuppressed: !activityCountsSafe,
      swiggyContributors: signalCountsSafe ? signalContributors.length : null,
      swiggyContributorsSuppressed: !signalCountsSafe,
      contributedDishLines: signalCountsSafe ? await CampusFoodSignal.countDocuments(baseSignalMatch) : null,
    },
    topDishes: dishGroups,
    topRestaurants: restaurantGroups,
    mealPeriods: mealGroups,
    dailyTrend: dailyGroups,
    cuisineInterest: cuisineGroups,
    budgetDistribution: budgetGroups,
    localGemDemand: localGems,
    directionalForecast,
    dataSources: [
      { key: 'swiggy', label: 'Student-consented Swiggy dish-line signals', description: 'Manual opt-in imports; not a full order count or sales report.' },
      { key: 'discovery', label: 'Student-consented CampusLoop discovery actions', description: 'Cuisine, meal-period and budget filter selections; raw search text is not stored.' },
      { key: 'gems', label: 'Local Gems community votes', description: 'Support and would-order votes; not confirmed purchases.' },
      { key: 'forecast', label: 'Directional heuristic', description: 'Compares recent contributed item units with the prior period; not a trained model.' },
    ],
    generatedAt: new Date().toISOString(),
  });
}));

export default router;
```


### CREATE — `src/lib/insightsApi.ts`

Copy the complete contents below into this exact file.

```typescript
import { apiRequest } from './api';

export type InsightConsent = { enabled: boolean; updatedAt: string | null; privacyThreshold: number };
export type InsightEvent = {
  eventType: 'meal_period_view' | 'filter_selection' | 'restaurant_view';
  dimensionType: 'meal_period' | 'cuisine' | 'budget_bucket' | 'restaurant';
  dimensionValue: string;
};

export type InsightOverview = {
  rangeDays: number;
  campus: { college: string; campusLocation: string };
  privacy: { minimumDistinctContributors: number; suppressedWhenBelowThreshold: boolean };
  metrics: {
    registeredStudents: number | null;
    registeredStudentsSuppressed: boolean;
    discoveryContributors: number | null;
    discoveryContributorsSuppressed: boolean;
    swiggyContributors: number | null;
    swiggyContributorsSuppressed: boolean;
    contributedDishLines: number | null;
  };
  topDishes: Array<{ dishName: string; restaurantName: string; units: number; contributorCount: number }>;
  topRestaurants: Array<{ restaurantName: string; units: number; contributorCount: number }>;
  mealPeriods: Array<{ mealPeriod: string; units: number; contributorCount: number }>;
  dailyTrend: Array<{ date: string; units: number; contributorCount: number }>;
  cuisineInterest: Array<{ cuisine: string; events: number; contributorCount: number }>;
  budgetDistribution: Array<{ budgetBucket: string; events: number; contributorCount: number }>;
  localGemDemand: Array<{ id: string; name: string; locality: string; cuisines: string[]; priceMin: number; priceMax: number; status: string; supportCount: number; wouldOrderCount: number; contributorCount: number }>;
  directionalForecast: null | { direction: 'increasing' | 'decreasing' | 'steady'; changePct: number; confidence: 'low' | 'medium' | 'high'; contributorCount: number; method: string; disclaimer: string };
  dataSources: Array<{ key: string; label: string; description: string }>;
  generatedAt: string;
};

export function fetchInsightConsent(token: string) {
  return apiRequest<InsightConsent>('/insights/consent', { token });
}

export function updateInsightConsent(token: string, enabled: boolean) {
  return apiRequest<{ enabled: boolean; message: string }>('/insights/consent', { method: 'PATCH', token, body: { enabled } });
}

export function fetchInsightOverview(token: string, days: 7 | 30) {
  return apiRequest<InsightOverview>(`/insights/overview?days=${days}`, { token });
}

export function recordInsightEvent(token: string, event: InsightEvent) {
  return apiRequest<{ recorded: boolean; reason: string }>('/insights/events', { method: 'POST', token, body: event });
}
```


### CREATE — `src/hooks/useInsightsTracker.ts`

Copy the complete contents below into this exact file.

```typescript
import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { recordInsightEvent, type InsightEvent } from '../lib/insightsApi';

export function useInsightsTracker() {
  const { token } = useAuth();
  return useCallback((event: InsightEvent) => {
    if (!token) return;
    void recordInsightEvent(token, event).catch(() => {
      // Activity tracking is best-effort and must never block food discovery.
    });
  }, [token]);
}
```


### CREATE — `src/components/auth/PartnerRoute.tsx`

Copy the complete contents below into this exact file.

```tsx
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function PartnerRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <div className="route-loading">Checking partner access…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== 'partner') return <Navigate to="/insights" replace />;
  return <Outlet />;
}
```


### CREATE — `src/pages/CampusInsightsPage.tsx`

Copy the complete contents below into this exact file.

```tsx
import { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowRight, BarChart3, CalendarDays, CheckCircle2, Clock3, LockKeyhole, RefreshCw, TrendingDown, TrendingUp, Utensils, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { fetchInsightConsent, fetchInsightOverview, updateInsightConsent, type InsightOverview } from '../lib/insightsApi';

const ORANGE = '#FF5200';
const PALETTE = ['#FF5200', '#F59E0B', '#16A36A', '#64748B'];
const mealLabels: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Evening snacks', dinner: 'Dinner' };
const budgetLabels: Record<string, string> = { under_100: 'Under ₹100', '100_150': '₹100–150', '150_200': '₹150–200', over_200: 'Over ₹200' };

function MetricCard({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: LucideIcon }) {
  return <article className="insight-metric-card"><span className="insight-metric-icon"><Icon size={18} /></span><span className="insight-metric-label">{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}


export function CampusInsightsPage() {
  const { user, token } = useAuth();
  const [days, setDays] = useState<7 | 30>(30);
  const [overview, setOverview] = useState<InsightOverview | null>(null);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingConsent, setSavingConsent] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError('');
    try {
      const [consentResult, data] = await Promise.all([fetchInsightConsent(token), fetchInsightOverview(token, days)]);
      setConsent(consentResult.enabled);
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campus insights.');
    } finally { setLoading(false); }
  }, [token, days]);

  useEffect(() => { void load(); }, [load]);

  async function changeConsent(enabled: boolean) {
    if (!token) return;
    setSavingConsent(true); setNotice(''); setError('');
    try {
      const result = await updateInsightConsent(token, enabled);
      setConsent(result.enabled);
      setNotice(result.message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update your analytics preference.');
    } finally { setSavingConsent(false); }
  }

  const roleHeading = user?.role === 'admin' ? 'Campus administrator insights' : user?.role === 'partner' ? 'Restaurant partner insights' : 'Your campus food pulse';
  const forecast = overview?.directionalForecast;
  const title = roleHeading;

  return (
    <section className="insights-page page-container">
      <header className="insights-hero">
        <div><span className="eyebrow">CAMPUSLOOP INTELLIGENCE</span><h1>{title}</h1><p>Privacy-preserving food signals for {user?.college} · {user?.campusLocation}.</p><div className="insights-source-pill"><span /> CONSENTED CAMPUS SIGNALS · INDIA TIME</div></div>
        <div className="insights-hero-icon"><BarChart3 size={48} /><span>Food pulse</span></div>
      </header>

      <div className="insights-toolbar">
        <div className="insights-range-switch"><button type="button" className={days === 7 ? 'active' : ''} onClick={() => setDays(7)}>Last 7 days</button><button type="button" className={days === 30 ? 'active' : ''} onClick={() => setDays(30)}>Last 30 days</button></div>
        <button className="button button-outline insights-refresh" type="button" onClick={() => void load()} disabled={loading}><RefreshCw size={14} /> Refresh</button>
      </div>

      {error && <div className="insights-alert insights-alert-error">{error}</div>}
      {notice && <div className="insights-alert insights-alert-success"><CheckCircle2 size={16} />{notice}</div>}

      <section className="insights-consent-card">
        <div className="insights-consent-icon"><LockKeyhole size={20} /></div>
        <div className="insights-consent-copy"><strong>Contribute CampusLoop discovery activity</strong><p>Optional. When enabled, CampusLoop records selected cuisine, meal-period and budget filters using pseudonymous identifiers. Raw search text and personal profile details are not collected for this dashboard. You can switch it off and delete your contributed discovery events at any time.</p></div>
        <button type="button" className={`insights-consent-toggle${consent ? ' enabled' : ''}`} onClick={() => void changeConsent(!consent)} disabled={savingConsent}>{savingConsent ? 'Saving…' : consent ? 'Enabled · Turn off' : 'Off · Opt in'}</button>
      </section>

      {loading ? <div className="insights-loading"><span /><span /><span /><span /></div> : overview ? <>
        <div className="insights-metric-grid">
          <MetricCard label="Registered students" value={overview.metrics.registeredStudents === null ? '—' : overview.metrics.registeredStudents.toLocaleString('en-IN')} detail={overview.metrics.registeredStudentsSuppressed ? 'Suppressed for privacy' : 'Accounts in this campus'} icon={Users} />
          <MetricCard label="Discovery contributors" value={overview.metrics.discoveryContributors === null ? '—' : overview.metrics.discoveryContributors.toLocaleString('en-IN')} detail={overview.metrics.discoveryContributorsSuppressed ? 'Need 5+ contributors' : 'Opted-in discovery users'} icon={Activity} />
          <MetricCard label="Swiggy contributors" value={overview.metrics.swiggyContributors === null ? '—' : overview.metrics.swiggyContributors.toLocaleString('en-IN')} detail={overview.metrics.swiggyContributorsSuppressed ? 'Need 5+ contributors' : 'Opted-in order-signal users'} icon={Utensils} />
          <MetricCard label="Dish-line signals" value={overview.metrics.contributedDishLines === null ? '—' : overview.metrics.contributedDishLines.toLocaleString('en-IN')} detail="Not an order or sales count" icon={CalendarDays} />
        </div>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">REAL CONSENTED ORDER SIGNALS</span><h2>What students have ordered</h2><p>Aggregated dish-line signals from students who opted into Swiggy contribution.</p></div><span className="insight-source-tag">Swiggy contribution</span></div>
          {overview.topDishes.length ? <div className="insights-two-column">
            <article className="insight-panel"><h3>Top dishes</h3><div className="insight-ranking-list">{overview.topDishes.map((item, index) => <div className="insight-ranking-row" key={`${item.dishName}-${item.restaurantName}`}><span className="insight-rank">{index + 1}</span><span className="insight-rank-copy"><strong>{item.dishName}</strong><small>{item.restaurantName}</small></span><span className="insight-rank-value">{item.units} units</span></div>)}</div></article>
            <article className="insight-panel"><h3>Meal-period activity</h3><div className="insight-chart-wrap"><ResponsiveContainer width="100%" height={260}><BarChart data={overview.mealPeriods.map((item) => ({ ...item, label: mealLabels[item.mealPeriod] || item.mealPeriod }))} margin={{ top: 10, right: 8, left: -18, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee8e3"/><XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="units" name="Contributed item units" fill={ORANGE} radius={[7, 7, 0, 0]}/></BarChart></ResponsiveContainer></div></article>
          </div> : <div className="insight-empty"><Utensils size={24}/><strong>Not enough campus activity yet</strong><p>Dish and meal-period rankings appear after at least five distinct students contribute Swiggy food signals for a group. Students can opt in from Integrations → Swiggy.</p><Link to="/integrations/swiggy" className="button button-outline">Open Swiggy integration <ArrowRight size={14}/></Link></div>}
          {overview.topRestaurants.length > 0 && <article className="insight-panel insight-restaurant-panel"><h3>Restaurants represented in contributed food signals</h3><div className="insight-ranking-list">{overview.topRestaurants.map((item, index) => <div className="insight-ranking-row" key={item.restaurantName}><span className="insight-rank">{index + 1}</span><span className="insight-rank-copy"><strong>{item.restaurantName}</strong><small>{item.contributorCount} distinct contributors</small></span><span className="insight-rank-value">{item.units} units</span></div>)}</div></article>}
          {overview.dailyTrend.length > 0 && <article className="insight-panel insight-daily-panel"><h3>Daily contributed item units · last 14 days</h3><div className="insight-chart-wrap"><ResponsiveContainer width="100%" height={230}><LineChart data={overview.dailyTrend} margin={{ top: 8, right: 10, left: -18, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee8e3"/><XAxis dataKey="date" tick={{ fontSize: 9 }} axisLine={false} tickLine={false}/><YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="units" name="Contributed item units" stroke={ORANGE} strokeWidth={2.5} dot={{ r: 3, fill: ORANGE }}/></LineChart></ResponsiveContainer></div></article>}
        </section>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">DISCOVERY INTEREST</span><h2>What students explore</h2><p>Filter selections, not purchases. Available only from students who opted into CampusLoop activity sharing.</p></div><span className="insight-source-tag">CampusLoop activity</span></div>
          <div className="insights-two-column">
            <article className="insight-panel"><h3>Cuisine interest</h3>{overview.cuisineInterest.length ? <div className="insight-ranking-list">{overview.cuisineInterest.map((item) => <div className="insight-ranking-row" key={item.cuisine}><span className="insight-rank-dot"/><span className="insight-rank-copy"><strong>{item.cuisine.replaceAll('-', ' ')}</strong><small>{item.contributorCount} distinct contributors</small></span><span className="insight-rank-value">{item.events} selections</span></div>)}</div> : <p className="insight-chart-empty">Not enough contributors for a cuisine group yet.</p>}</article>
            <article className="insight-panel"><h3>Budget selections</h3>{overview.budgetDistribution.length ? <div className="insight-chart-wrap"><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={overview.budgetDistribution.map((item) => ({ name: budgetLabels[item.budgetBucket] || item.budgetBucket, value: item.events }))} dataKey="value" nameKey="name" outerRadius={88} innerRadius={48} paddingAngle={3}>{overview.budgetDistribution.map((item, index) => <Cell key={item.budgetBucket} fill={PALETTE[index % PALETTE.length]}/>)}</Pie><Tooltip/><Legend verticalAlign="bottom" height={36}/></PieChart></ResponsiveContainer></div> : <p className="insight-chart-empty">Budget distribution appears after enough students opt in and select budget filters.</p>}</article>
          </div>
        </section>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">COMMUNITY DEMAND</span><h2>Local Gems worth reviewing</h2><p>Community votes are interest signals, not confirmed purchases or partnerships.</p></div><Link to="/gems" className="text-link">Explore Local Gems <ArrowRight size={14}/></Link></div>
          {overview.localGemDemand.length ? <div className="insight-gem-grid">{overview.localGemDemand.map((gem) => <article className="insight-gem-card" key={gem.id}><div><strong>{gem.name}</strong><small>{gem.locality} · ₹{gem.priceMin}–₹{gem.priceMax}</small></div><div className="insight-gem-votes"><span>{gem.supportCount} supports</span><span>{gem.wouldOrderCount} would order</span></div><small>{gem.contributorCount} distinct contributors · {gem.status.replaceAll('_', ' ')}</small></article>)}</div> : <div className="insight-chart-empty">Local Gem demand groups appear here once at least five distinct students have voted for a suggestion.</div>}
        </section>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">DIRECTIONAL SIGNAL, NOT A PROMISE</span><h2>Demand outlook</h2><p>Simple comparison of recent and previous contributed item units. This is not a trained forecasting model.</p></div><span className="insight-source-tag">Heuristic</span></div>
          <article className="insight-forecast-card">{forecast ? <><span className={`insight-forecast-icon ${forecast.direction}`}>{forecast.direction === 'increasing' ? <TrendingUp size={22}/> : forecast.direction === 'decreasing' ? <TrendingDown size={22}/> : <Activity size={22}/>}</span><div><span className="insight-forecast-label">Directional demand signal</span><strong>{forecast.direction.charAt(0).toUpperCase() + forecast.direction.slice(1)} · {forecast.changePct > 0 ? '+' : ''}{forecast.changePct}%</strong><p>{forecast.disclaimer}</p><small>Confidence: {forecast.confidence} · {forecast.contributorCount} distinct contributors</small></div></> : <><span className="insight-forecast-icon"><Clock3 size={22}/></span><div><span className="insight-forecast-label">Not enough data for a directional estimate</span><strong>Waiting for 5+ contributors</strong><p>CampusLoop will show a directional signal after enough students contribute order data.</p></div></>}</article>
        </section>

        <section className="insights-section-block"><div className="insights-section-heading"><div><span className="eyebrow">SOURCE TRANSPARENCY</span><h2>Where these insights come from</h2></div></div><div className="insight-source-grid">{overview.dataSources.map((source) => <article className="insight-source-card" key={source.key}><strong>{source.label}</strong><p>{source.description}</p></article>)}</div><p className="insight-updated-note"><Clock3 size={13}/> Updated {new Date(overview.generatedAt).toLocaleString('en-IN')} · Minimum group size: {overview.privacy.minimumDistinctContributors} distinct contributors.</p></section>
      </> : null}
    </section>
  );
}
```


### CREATE — `src/lib/insightsMath.ts`

Copy the complete contents below into this exact file.

```typescript
export function formatInsightValue(value: number | null, minimumContributors = 5) {
  if (value === null || !Number.isFinite(value)) return `Hidden until at least ${minimumContributors} contributors`;
  return value.toLocaleString('en-IN');
}

export function budgetBucketForPrice(maxPrice: number | '') {
  if (maxPrice === 100) return 'under_100';
  if (maxPrice === 150) return '100_150';
  if (maxPrice === 200) return '150_200';
  return '';
}
```


### CREATE — `src/lib/insightsMath.test.ts`

Copy the complete contents below into this exact file.

```typescript
import { describe, expect, it } from 'vitest';
import { budgetBucketForPrice, formatInsightValue } from './insightsMath';

describe('Module 7 insight helpers', () => {
  it('maps selected price caps to coarse budget buckets', () => {
    expect(budgetBucketForPrice(100)).toBe('under_100');
    expect(budgetBucketForPrice(150)).toBe('100_150');
    expect(budgetBucketForPrice(200)).toBe('150_200');
    expect(budgetBucketForPrice('')).toBe('');
  });

  it('suppresses missing values and formats visible counts', () => {
    expect(formatInsightValue(null)).toBe('Hidden until at least 5 contributors');
    expect(formatInsightValue(1250)).toBe('1,250');
  });
});
```


### CREATE — `docs/MODULE-7.md`

Copy the complete contents below into this exact file.

```typescript
# Module 7 — Campus Intelligence

Module 7 adds campus-scoped insights built from explicitly consented data. It does not use seeded sample popularity scores as real rankings.

## Pages

- `/insights` — authenticated student campus food pulse.
- `/admin/insights` — administrator view, protected by `AdminRoute`.
- `/partner/insights` — restaurant-partner view, protected by `PartnerRoute`.

The same dashboard component is reused, and every API response is scoped to the signed-in account's college and campus. The frontend role label changes by role; it does not grant cross-campus access.

## Data sources

1. `CampusFoodSignal`: manual, separately consented Swiggy dish-line imports. Module 7 adds a keyed `campusKey`. Older signals without this key are excluded; re-syncing a user's order contribution updates the existing signal's campus key.
2. `CampusActivityEvent`: optional CampusLoop filter interactions (cuisine, meal-period, coarse budget bucket and restaurant page views). Raw free-text searches are not accepted by the event API.
3. `RestaurantVote`: Local Gems support and would-order votes. These are community-interest signals, not purchases.
4. Directional demand outlook: a small heuristic comparison of recent and previous contributed item units. It is not a trained forecasting model.

## Privacy

- CampusLoop activity consent and Swiggy order contribution consent are separate controls.
- A user can disable CampusLoop activity sharing; their CampusActivityEvent records are deleted.
- Existing Swiggy contribution revocation deletes that contributor's CampusFoodSignal records.
- Aggregated groups are returned only when at least five distinct contributors are present.
- Campus scoping uses a one-way HMAC key rather than storing raw college/campus identifiers on the event documents.
- No order IDs, payment information, addresses, raw query text or contact data are added to analytics records.

## Configuration

Add a separate backend-only `ANALYTICS_HMAC_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Paste the output into `backend/.env`:

```env
ANALYTICS_HMAC_KEY=your-generated-base64-key
```

Do not commit `.env`. Keep this key stable. Rotating it will make old pseudonymous campus keys unavailable to future aggregation unless a deliberate migration is written.

## Setup and verification

From the repository root:

```bash
npm install
npm run typecheck
npm test
```

Then:

```bash
npm run typecheck:api
npm run build:api
```

Start MongoDB, backend and frontend as documented in the root README. The analytics dashboard should show suppressed / insufficient-data states until enough distinct contributors have opted in and generated events or Swiggy signals.

## API

- `GET /api/insights/consent`
- `PATCH /api/insights/consent` with `{ "enabled": true|false }`
- `POST /api/insights/events` — accepts only approved dimensions; never send raw search text
- `GET /api/insights/overview?days=7|30`

All four endpoints require a CampusLoop bearer token.


## Role setup for local testing

Public registration creates student accounts only. To test the role-protected views, update a trusted account's role directly in MongoDB after registration:

```javascript
db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } })
db.users.updateOne({ email: "partner@example.com" }, { $set: { role: "partner" } })
```

Sign out and sign in again so the frontend fetches the updated role from the API. Do not expose role selection in public registration.
```


### REPLACE — `backend/src/models/CampusFoodSignal.ts`

Copy the complete contents below into this exact file.

```typescript
import { Schema, model, models } from 'mongoose';

const campusFoodSignalSchema = new Schema(
  {
    // Pseudonymous HMAC, not a CampusLoop user id or email.
    contributorKey: { type: String, required: true, index: true },
    // Campus scope is an HMAC. Older signals without a campusKey stay excluded until re-synced.
    campusKey: { type: String, default: '', index: true },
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

campusFoodSignalSchema.index({ campusKey: 1, dateBucket: 1, mealPeriod: 1, dishName: 1 });
export const CampusFoodSignal = models.CampusFoodSignal || model('CampusFoodSignal', campusFoodSignalSchema);
```


### REPLACE — `backend/src/routes/swiggy.ts`

Copy the complete contents below into this exact file.

```typescript
import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { SwiggyConnection } from '../models/SwiggyConnection.js';
import { SwiggyOAuthAttempt } from '../models/SwiggyOAuthAttempt.js';
import { CampusFoodSignal } from '../models/CampusFoodSignal.js';
import { encryptSecret, decryptSecret } from '../utils/secretBox.js';
import { createOAuthState, createPkcePair, hashOAuthState, pseudonymousContributorKey, sourceFingerprint } from '../utils/swiggyCrypto.js';
import { campusAnalyticsKey, analyticsKeyIsValid } from '../utils/analyticsCrypto.js';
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
  if (enabled && !analyticsKeyIsValid()) { res.status(503).json({ message: 'Campus analytics is not configured yet. Add a valid base64-encoded 32-byte ANALYTICS_HMAC_KEY to backend/.env before enabling contribution.' }); return; }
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
  await CampusFoodSignal.deleteMany({ contributorKey: pseudonymousContributorKey(userId) });
  res.json({ connected: false, message: 'Swiggy disconnected from CampusLoop.' });
}));

export default router;
```


### REPLACE — `backend/src/app.ts`

Copy the complete contents below into this exact file.

```typescript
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
```


### REPLACE — `backend/.env.example`

Copy the complete contents below into this exact file.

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

# Optional CampusLoop AI. Leave blank to use the rule-based demo assistant.
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6.3-astra

# Separate 32-byte HMAC key for privacy-preserving campus analytics.
# Generate: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
ANALYTICS_HMAC_KEY=
```


### REPLACE — `package.json`

Copy the complete contents below into this exact file.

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
    "typecheck:api": "npm --prefix backend run typecheck",
    "seed:discovery": "npm --prefix backend run seed:discovery"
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
    "tailwind-merge": "^2.6.0",
    "recharts": "^2.15.0"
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


### REPLACE — `src/app/App.tsx`

Copy the complete contents below into this exact file.

```tsx
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ProfilePage } from '../pages/ProfilePage';
import { TrendingPage } from '../pages/TrendingPage';
import { RestaurantsPage } from '../pages/RestaurantsPage';
import { RestaurantDetailPage } from '../pages/RestaurantDetailPage';
import { SwiggyIntegrationPage } from '../pages/SwiggyIntegrationPage';
import { AiAssistantPage } from '../pages/AiAssistantPage';
import { LocalGemsPage } from '../pages/LocalGemsPage';
import { GemDetailPage } from '../pages/GemDetailPage';
import { AdminGemsPage } from '../pages/AdminGemsPage';
import { CampusInsightsPage } from '../pages/CampusInsightsPage';
import { PartnerRoute } from '../components/auth/PartnerRoute';
import { AdminRoute } from '../components/auth/AdminRoute';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="trending" element={<TrendingPage />} />
          <Route path="restaurants" element={<RestaurantsPage />} />
          <Route path="restaurants/:slug" element={<RestaurantDetailPage />} />
          <Route path="gems" element={<LocalGemsPage />} />
          <Route path="gems/:id" element={<GemDetailPage />} />
          <Route element={<ProtectedRoute />}><Route path="insights" element={<CampusInsightsPage />} /></Route>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="integrations/swiggy" element={<SwiggyIntegrationPage />} />
            <Route path="ai" element={<AiAssistantPage />} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="admin/local-gems" element={<AdminGemsPage />} />
            <Route path="admin/insights" element={<CampusInsightsPage />} />
          </Route>
          <Route element={<PartnerRoute />}>
            <Route path="partner/insights" element={<CampusInsightsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```


### REPLACE — `src/pages/TrendingPage.tsx`

Copy the complete contents below into this exact file.

```tsx
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Filter, Leaf, Search, TrendingUp, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '../components/SectionHeading';
import { DiscoveryDishCard } from '../components/discovery/DiscoveryDishCard';
import { fetchDishes, type DiscoveryDish } from '../lib/discoveryApi';
import { useInsightsTracker } from '../hooks/useInsightsTracker';
import { budgetBucketForPrice } from '../lib/insightsMath';

const mealTabs = [
  { id: '', label: 'All day', emoji: '🍽️' },
  { id: 'breakfast', label: 'Breakfast', emoji: '☀️' },
  { id: 'lunch', label: 'Lunch', emoji: '🍱' },
  { id: 'snacks', label: 'Evening snacks', emoji: '🌤️' },
  { id: 'dinner', label: 'Dinner', emoji: '🌙' },
];

export function TrendingPage() {
  const [dishes, setDishes] = useState<DiscoveryDish[]>([]);
  const track = useInsightsTracker();
  const [query, setQuery] = useState('');
  const [mealPeriod, setMealPeriod] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [vegetarian, setVegetarian] = useState(false);
  const [sort, setSort] = useState('popular');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestKey = useMemo(() => JSON.stringify({ q: query.trim(), mealPeriod, cuisine, maxPrice, vegetarian, sort }), [query, mealPeriod, cuisine, maxPrice, vegetarian, sort]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const result = await fetchDishes({ q: query.trim(), mealPeriod, cuisine, maxPrice, vegetarian, sort });
        if (active) setDishes(result.dishes);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load food discovery right now.');
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [requestKey]);

  function resetFilters() {
    setQuery(''); setMealPeriod(''); setCuisine(''); setMaxPrice(''); setVegetarian(false); setSort('popular');
  }

  return (
    <section className="discovery-page page-container">
      <div className="discovery-page-hero">
        <div>
          <span className="eyebrow">CAMPUS FOOD DISCOVERY</span>
          <h1>What your campus <em>could be craving.</em></h1>
          <p>Explore dishes by meal time, cuisine and budget. These are seeded demo rankings until verified CampusLoop activity is available.</p>
          <div className="discovery-page-links"><Link to="/restaurants" className="button button-primary">Explore restaurants <ArrowRight size={16} /></Link><span><span className="demo-dot" /> DEMO CATALOG</span></div>
        </div>
        <div className="discovery-hero-art"><img src="https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=1000&q=85" alt="A bowl of fragrant biryani" /><div><TrendingUp size={17} /><span><strong>Food pulse</strong><small>Illustrative demo signals</small></span></div></div>
      </div>

      <div className="discovery-notice"><span><UtensilsCrossed size={16} /></span><p><strong>Demo data, not live orders.</strong> Popularity scores and trend percentages are seeded examples. CampusLoop will show verified campus activity only after real data is collected.</p></div>

      <section className="discovery-section">
        <SectionHeading eyebrow="THE CAMPUS MENU" title="Explore trending dishes" description="Find something that fits the moment, your taste and your budget." action={<Link to="/restaurants" className="text-link">Browse restaurants <ArrowRight size={15} /></Link>} />
        <div className="meal-tabs" role="group" aria-label="Filter by meal period">
          {mealTabs.map((tab) => <button key={tab.id || 'all'} type="button" className={mealPeriod === tab.id ? 'active' : ''} onClick={() => { setMealPeriod(tab.id); if (tab.id) track({ eventType: 'meal_period_view', dimensionType: 'meal_period', dimensionValue: tab.id }); }}><span>{tab.emoji}</span>{tab.label}</button>)}
        </div>
        <div className="discovery-filter-panel">
          <label className="discovery-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dosa, momos, biryani..." aria-label="Search dishes" /></label>
          <label className="filter-select"><span>Cuisine</span><select value={cuisine} onChange={(event) => { const value = event.target.value; setCuisine(value); if (value) track({ eventType: 'filter_selection', dimensionType: 'cuisine', dimensionValue: value }); }}><option value="">All cuisines</option><option value="south-indian">South Indian</option><option value="north-indian">North Indian</option><option value="street-food">Street food</option><option value="indo-chinese">Indo-Chinese</option><option value="biryani">Biryani</option></select></label>
          <label className="filter-select"><span>Budget</span><select value={maxPrice} onChange={(event) => { const value = event.target.value ? Number(event.target.value) : ''; setMaxPrice(value); const bucket = budgetBucketForPrice(value); if (bucket) track({ eventType: 'filter_selection', dimensionType: 'budget_bucket', dimensionValue: bucket }); }}><option value="">Any price</option><option value="100">Under ₹100</option><option value="150">Under ₹150</option><option value="200">Under ₹200</option></select></label>
          <label className="filter-select"><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="popular">Popularity</option><option value="trending">Trending up</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
          <button type="button" className={`veg-filter${vegetarian ? ' active' : ''}`} onClick={() => setVegetarian((value) => !value)} aria-pressed={vegetarian}><Leaf size={15} /> Veg only</button>
          <button type="button" className="reset-filter" onClick={resetFilters}><Filter size={14} /> Reset</button>
        </div>

        {loading ? <div className="discovery-loading"><span /><span /><span /><span /></div> : error ? <div className="discovery-empty"><strong>We couldn't load the catalog.</strong><p>{error}</p><button className="button button-outline" onClick={resetFilters}>Reset filters</button></div> : dishes.length ? <><div className="discovery-results-line"><span>{dishes.length} dishes found</span><span>Demo popularity ranking</span></div><div className="discovery-dish-grid">{dishes.map((dish, index) => <DiscoveryDishCard key={dish._id} dish={dish} rank={index + 1} />)}</div></> : <div className="discovery-empty"><strong>No dishes match these filters.</strong><p>Try a different cuisine, budget or meal period.</p><button className="button button-outline" onClick={resetFilters}>Clear all filters</button></div>}
      </section>
    </section>
  );
}
```


### REPLACE — `src/pages/RestaurantsPage.tsx`

Copy the complete contents below into this exact file.

```tsx
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '../components/SectionHeading';
import { RestaurantCard } from '../components/discovery/RestaurantCard';
import { fetchRestaurants, type DiscoveryRestaurant } from '../lib/discoveryApi';
import { useInsightsTracker } from '../hooks/useInsightsTracker';

export function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState<DiscoveryRestaurant[]>([]);
  const track = useInsightsTracker();
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [sort, setSort] = useState('popular');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestKey = useMemo(() => JSON.stringify({ q: query.trim(), cuisine, maxPrice, sort }), [query, cuisine, maxPrice, sort]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const result = await fetchRestaurants({ q: query.trim(), cuisine, maxPrice, sort });
        if (active) setRestaurants(result.restaurants);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load restaurants.');
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [requestKey]);

  return (
    <section className="discovery-page page-container">
      <div className="restaurants-page-heading"><span className="eyebrow">LOCAL FOOD DIRECTORY</span><h1>Find your next <em>favourite place.</em></h1><p>Browse restaurants around the sample campus, compare cuisines and explore their menu ideas.</p><div className="discovery-page-links"><Link to="/trending" className="button button-outline">Explore dishes <ArrowRight size={15} /></Link><span><span className="demo-dot" /> DEMO CATALOG</span></div></div>
      <div className="discovery-notice"><span><Store size={16} /></span><p><strong>Restaurant directory preview.</strong> Listings, sample popularity scores and Swiggy indicators are seeded demo data, not verified live business information.</p></div>
      <section className="discovery-section">
        <SectionHeading eyebrow="PLACES TO EXPLORE" title="Popular around campus" description="Find quick bites, comfort food and neighbourhood favourites." />
        <div className="restaurant-filter-row">
          <label className="discovery-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search restaurant or locality..." /></label>
          <label className="filter-select"><span>Cuisine</span><select value={cuisine} onChange={(event) => { const value = event.target.value; setCuisine(value); if (value) track({ eventType: 'filter_selection', dimensionType: 'cuisine', dimensionValue: value }); }}><option value="">All cuisines</option><option value="south-indian">South Indian</option><option value="north-indian">North Indian</option><option value="street-food">Street food</option><option value="indo-chinese">Indo-Chinese</option><option value="biryani">Biryani</option></select></label>
          <label className="filter-select"><span>Budget for two</span><select value={maxPrice} onChange={(event) => setMaxPrice(event.target.value ? Number(event.target.value) : '')}><option value="">Any budget</option><option value="200">Up to ₹200</option><option value="250">Up to ₹250</option><option value="300">Up to ₹300</option></select></label>
          <label className="filter-select"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="popular">Popularity</option><option value="budget">Budget first</option><option value="new">Recently added</option></select></label>
        </div>
        {loading ? <div className="discovery-loading"><span /><span /><span /></div> : error ? <div className="discovery-empty"><strong>Unable to load restaurants.</strong><p>{error}</p></div> : restaurants.length ? <><div className="discovery-results-line"><span>{restaurants.length} places found</span><span>Sample campus directory</span></div><div className="restaurant-grid">{restaurants.map((restaurant, index) => <RestaurantCard key={restaurant._id} restaurant={restaurant} rank={index + 1} />)}</div></> : <div className="discovery-empty"><strong>No restaurants match these filters.</strong><p>Try a wider budget or another cuisine.</p><button className="button button-outline" onClick={() => { setQuery(''); setCuisine(''); setMaxPrice(''); setSort('popular'); }}>Clear filters</button></div>}
      </section>
    </section>
  );
}
```


### REPLACE — `src/pages/RestaurantDetailPage.tsx`

Copy the complete contents below into this exact file.

```tsx
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Clock3, MapPin, Store } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DiscoveryDishCard } from '../components/discovery/DiscoveryDishCard';
import { fetchRestaurant, type DiscoveryDish, type DiscoveryRestaurant } from '../lib/discoveryApi';
import { useInsightsTracker } from '../hooks/useInsightsTracker';

export function RestaurantDetailPage() {
  const { slug = '' } = useParams();
  const track = useInsightsTracker();
  const [restaurant, setRestaurant] = useState<DiscoveryRestaurant | null>(null);
  const [dishes, setDishes] = useState<Array<DiscoveryDish & { restaurant: DiscoveryDish['restaurant'] }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    fetchRestaurant(slug).then((result) => {
      if (!active) return;
      setRestaurant(result.restaurant);
      track({ eventType: 'restaurant_view', dimensionType: 'restaurant', dimensionValue: result.restaurant.slug });
      const restaurantSummary = { name: result.restaurant.name, slug: result.restaurant.slug, locality: result.restaurant.locality, isSwiggyListed: result.restaurant.isSwiggyListed };
      setDishes(result.dishes.map((dish) => ({ ...dish, restaurant: dish.restaurant ?? restaurantSummary })) as Array<DiscoveryDish & { restaurant: DiscoveryDish['restaurant'] }>);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'Unable to load this restaurant.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug, track]);

  if (loading) return <div className="page-container discovery-empty detail-state">Loading restaurant details…</div>;
  if (error || !restaurant) return <div className="page-container discovery-empty detail-state"><strong>Restaurant not found</strong><p>{error || 'This restaurant is not in the current demo catalog.'}</p><Link to="/restaurants" className="button button-outline">Back to restaurants</Link></div>;

  return (
    <section className="restaurant-detail-page page-container">
      <Link to="/restaurants" className="back-link"><ArrowLeft size={15} /> All restaurants</Link>
      <div className="restaurant-detail-hero">
        <img src={restaurant.coverImage} alt={`${restaurant.name} cover`} />
        <div className="restaurant-detail-shade" />
        <div className="restaurant-detail-copy"><span className="badge badge-light">DEMO LISTING</span><h1>{restaurant.name}</h1><p>{restaurant.description}</p><div><span><MapPin size={14} /> {restaurant.locality}</span><span><Store size={14} /> {restaurant.priceBand}</span></div></div>
      </div>
      <div className="restaurant-detail-meta-grid">
        <div><span>CUISINE</span><strong>{restaurant.cuisines.map((item) => item.replaceAll('-', ' ')).join(' · ')}</strong></div>
        <div><span>ADDRESS</span><strong>{restaurant.address}</strong></div>
        <div><span>OPENING INFO</span><strong><Clock3 size={14} /> {restaurant.openingNote}</strong></div>
        <div><span>SWIGGY STATUS</span><strong>{restaurant.isSwiggyListed ? 'Demo indicator: listed' : 'Not confirmed in demo catalog'}</strong></div>
      </div>
      <div className="discovery-notice"><span><Store size={16} /></span><p><strong>Sample restaurant profile.</strong> Contact, hours, availability, prices and Swiggy listing status must be verified before users rely on them.</p></div>
      <section className="discovery-section restaurant-menu-section">
        <div className="section-heading"><div><span className="eyebrow">MENU IDEAS</span><h2>Popular picks to explore</h2><p>Illustrative dish cards from this demo restaurant.</p></div><Link to="/trending" className="text-link">All trending dishes <ArrowUpRight size={15} /></Link></div>
        {dishes.length ? <div className="discovery-dish-grid">{dishes.map((dish, index) => <DiscoveryDishCard key={dish._id} dish={dish} rank={index + 1} />)}</div> : <div className="discovery-empty">No dishes have been added to this demo restaurant yet.</div>}
      </section>
    </section>
  );
}
```


### REPLACE — `src/components/Navbar.tsx`

Copy the complete contents below into this exact file.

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
        <div className="topbar-actions"><Link to="/integrations/swiggy" className="swiggy-connect"><span className="swiggy-dot" />Connect Swiggy</Link>{user ? <><Link to="/dashboard" className="login-link">Dashboard</Link>{user.role === 'admin' && <Link to="/admin/insights" className="login-link">Admin insights</Link>}{user.role === 'partner' && <Link to="/partner/insights" className="login-link">Partner insights</Link>}<Link to="/profile" className="profile-nav-link"><span className="nav-avatar">{user.fullName.slice(0, 1).toUpperCase()}</span>Account</Link><button className="nav-logout" onClick={logout}>Sign out</button></> : <><Link to="/login" className="login-link">Sign in</Link><Link to="/register" className="button button-small button-primary">Get started</Link></>}</div>
        <button className="mobile-menu-button" aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      {mobileOpen && <div className="mobile-menu page-container"><div className="mobile-campus-row"><span className="campus-pin" /><select aria-label="Select your campus" value={campus} onChange={(e) => updateCampus(e.target.value)}>{campuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></div><nav aria-label="Mobile navigation">{navItems.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}><Icon size={18} />{label}</NavLink>)}</nav><div className="mobile-menu-actions">{user ? <><Link to="/dashboard" className="button button-outline"><UserRound size={16} />Dashboard</Link><button className="button button-primary" onClick={logout}>Sign out</button></> : <><Link to="/integrations/swiggy" className="button button-outline"><Utensils size={16} />Connect Swiggy</Link><Link to="/register" className="button button-primary">Create your account</Link></>}</div></div>}
    </header>
  );
}
```


## APPEND — CSS

Append the following block to the **bottom** of `src/styles/globals.css`. Do not replace the existing stylesheet.

```css
/* Module 7 — Campus Intelligence */
.insights-page { padding-top: 45px; padding-bottom: 90px; }
.insights-hero { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 34px 38px; border: 1px solid #f0e4dc; border-radius: 24px; background: linear-gradient(120deg, #fff5ef, #fff 68%); }
.insights-hero h1 { margin: 0; color: #28282c; font: 850 clamp(27px, 4vw, 43px)/1.1 'Manrope', sans-serif; letter-spacing: -1.8px; }
.insights-hero p { margin: 12px 0 15px; color: #777982; font-size: 12px; }
.insights-source-pill { display: inline-flex; align-items: center; gap: 7px; color: #69716d; font-size: 8px; font-weight: 850; letter-spacing: .12em; }
.insights-source-pill span { width: 7px; height: 7px; border-radius: 50%; background: #27945e; }
.insights-hero-icon { display: grid; width: 128px; height: 128px; flex: 0 0 auto; place-items: center; align-content: center; gap: 7px; border: 1px solid #ffd9c8; border-radius: 27px; color: #e85b24; background: #fff; box-shadow: 0 15px 34px rgba(92, 49, 23, .07); }
.insights-hero-icon span { color: #777982; font-size: 10px; font-weight: 750; }
.insights-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin: 23px 0; }
.insights-range-switch { display: inline-flex; gap: 4px; padding: 4px; border: 1px solid #eee8e3; border-radius: 999px; background: #fff; }
.insights-range-switch button { min-height: 34px; padding: 0 14px; border: 0; border-radius: 999px; color: #777982; background: transparent; font-size: 10px; font-weight: 750; }
.insights-range-switch button.active { color: #c74b1a; background: #fff0e8; }
.insights-refresh { min-height: 37px; }
.insights-consent-card { display: flex; align-items: center; gap: 15px; padding: 19px 21px; border: 1px solid #e9e5df; border-radius: 17px; background: #fff; }
.insights-consent-icon { display: grid; width: 42px; height: 42px; flex: 0 0 auto; place-items: center; border-radius: 13px; color: #d65320; background: #fff1e9; }
.insights-consent-copy { flex: 1; min-width: 0; }
.insights-consent-copy strong { color: #36373d; font-size: 12px; }
.insights-consent-copy p { margin: 6px 0 0; color: #858791; font-size: 10px; line-height: 1.65; }
.insights-consent-toggle { min-height: 38px; flex: 0 0 auto; padding: 0 14px; border: 1px solid #d9d7d4; border-radius: 10px; color: #62646c; background: #fff; font-size: 10px; font-weight: 800; }
.insights-consent-toggle.enabled { color: #207b4c; border-color: #bfe0cb; background: #eef8f1; }
.insights-consent-toggle:disabled { opacity: .6; cursor: wait; }
.insights-alert { display: flex; align-items: center; gap: 8px; margin: 14px 0; padding: 12px 14px; border-radius: 11px; font-size: 11px; }
.insights-alert-error { color: #a63d2c; background: #fff0ed; }
.insights-alert-success { color: #227c4b; background: #eef8f1; }
.insights-metric-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 13px; margin-top: 19px; }
.insight-metric-card { display: grid; gap: 8px; min-height: 144px; padding: 17px; border: 1px solid #eee9e5; border-radius: 15px; background: #fff; }
.insight-metric-icon { display: grid; width: 32px; height: 32px; place-items: center; border-radius: 10px; color: #e85b24; background: #fff1e9; }
.insight-metric-label { color: #858791; font-size: 9px; font-weight: 750; }
.insight-metric-card > strong { color: #292a30; font: 850 25px 'Manrope', sans-serif; }
.insight-metric-card > small { color: #a0a0a5; font-size: 9px; }
.insight-suppressed { color: #9a7a55; font-size: 9px; font-weight: 650; }
.insights-section-block { margin-top: 43px; }
.insights-section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; margin-bottom: 17px; }
.insights-section-heading h2 { margin: 0; color: #292a30; font: 850 23px 'Manrope', sans-serif; letter-spacing: -.8px; }
.insights-section-heading p { margin: 7px 0 0; color: #858791; font-size: 10px; line-height: 1.6; }
.insight-source-tag { padding: 7px 10px; border: 1px solid #eae4df; border-radius: 999px; color: #8b7a6f; background: #fff; font-size: 8px; font-weight: 850; letter-spacing: .08em; white-space: nowrap; }
.insights-two-column { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 15px; }
.insight-panel { min-width: 0; padding: 19px; border: 1px solid #eee9e5; border-radius: 16px; background: #fff; }
.insight-panel h3 { margin: 0 0 16px; color: #3d3e44; font: 800 13px 'Manrope', sans-serif; }
.insight-ranking-list { display: grid; gap: 0; }
.insight-ranking-row { display: flex; align-items: center; gap: 11px; min-height: 55px; border-top: 1px solid #f2eeeb; }
.insight-ranking-row:first-child { border-top: 0; }
.insight-rank { display: grid; width: 26px; height: 26px; flex: 0 0 auto; place-items: center; border-radius: 8px; color: #d65320; background: #fff1e9; font-size: 10px; font-weight: 850; }
.insight-rank-dot { width: 8px; height: 8px; flex: 0 0 auto; border-radius: 50%; background: #ff8a57; }
.insight-rank-copy { display: grid; flex: 1; min-width: 0; gap: 4px; }
.insight-rank-copy strong { overflow: hidden; color: #414249; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.insight-rank-copy small { color: #a0a0a5; font-size: 9px; text-transform: capitalize; }
.insight-rank-value { color: #656771; font-size: 9px; font-weight: 800; white-space: nowrap; }
.insight-chart-wrap { width: 100%; height: 260px; }
.insight-chart-empty { display: grid; min-height: 150px; place-items: center; align-content: center; padding: 20px; border: 1px dashed #e8e1db; border-radius: 13px; color: #90919a; font-size: 10px; line-height: 1.6; text-align: center; }
.insight-empty { display: grid; justify-items: center; gap: 9px; padding: 35px 20px; border: 1px dashed #e8e1db; border-radius: 16px; color: #8a8b93; background: #fff; text-align: center; }
.insight-empty > svg { color: #e85b24; }
.insight-empty strong { color: #43444a; font-size: 13px; }
.insight-empty p { max-width: 520px; margin: 0 0 7px; font-size: 10px; line-height: 1.7; }
.insight-gem-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.insight-gem-card { display: grid; gap: 13px; padding: 16px; border: 1px solid #eee9e5; border-radius: 14px; background: #fff; }
.insight-gem-card > div:first-child { display: grid; gap: 5px; }
.insight-gem-card strong { color: #414249; font-size: 12px; }
.insight-gem-card small { color: #96979e; font-size: 9px; text-transform: capitalize; }
.insight-gem-votes { display: flex; flex-wrap: wrap; gap: 7px; }
.insight-gem-votes span { padding: 6px 8px; border-radius: 7px; color: #5c7867; background: #eef8f1; font-size: 8px; font-weight: 750; }
.insight-forecast-card { display: flex; align-items: center; gap: 17px; padding: 21px; border: 1px solid #eee5de; border-radius: 16px; background: #fffaf6; }
.insight-forecast-icon { display: grid; width: 48px; height: 48px; flex: 0 0 auto; place-items: center; border-radius: 14px; color: #9b7d5b; background: #f6eadc; }
.insight-forecast-icon.increasing { color: #1c8a50; background: #e8f6ed; }
.insight-forecast-icon.decreasing { color: #ad6748; background: #fff0e8; }
.insight-forecast-card > div { display: grid; gap: 5px; }
.insight-forecast-label { color: #8f8076; font-size: 9px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
.insight-forecast-card strong { color: #33343a; font: 850 20px 'Manrope', sans-serif; }
.insight-forecast-card p { margin: 0; color: #777982; font-size: 10px; line-height: 1.6; }
.insight-forecast-card small { color: #9a9ba1; font-size: 9px; text-transform: capitalize; }
.insight-source-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
.insight-source-card { padding: 15px; border: 1px solid #eee9e5; border-radius: 12px; background: #fff; }
.insight-source-card strong { color: #4a4b51; font-size: 10px; }
.insight-source-card p { margin: 6px 0 0; color: #8c8d95; font-size: 9px; line-height: 1.6; }
.insight-updated-note { display: flex; align-items: center; gap: 6px; margin: 13px 0 0; color: #a0a0a5; font-size: 9px; }
.insights-loading { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 13px; margin-top: 20px; }
.insights-loading span { height: 135px; border-radius: 15px; background: linear-gradient(90deg, #f1eeeb 25%, #faf8f6 50%, #f1eeeb 75%); background-size: 200% 100%; animation: insights-shimmer 1.4s ease infinite; }
@keyframes insights-shimmer { to { background-position: -200% 0; } }
@media (max-width: 900px) { .insights-metric-grid, .insights-loading { grid-template-columns: repeat(2, minmax(0, 1fr)); } .insight-gem-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 680px) { .insights-page { padding-top: 25px; } .insights-hero { padding: 24px 21px; } .insights-hero-icon { width: 76px; height: 76px; border-radius: 19px; } .insights-hero-icon svg { width: 30px; } .insights-hero-icon span { font-size: 8px; } .insights-consent-card { align-items: flex-start; flex-wrap: wrap; } .insights-consent-copy { flex-basis: calc(100% - 60px); } .insights-consent-toggle { margin-left: 57px; } .insights-two-column { grid-template-columns: 1fr; } .insights-section-heading { align-items: flex-start; flex-direction: column; } .insight-gem-grid, .insight-source-grid { grid-template-columns: 1fr; } .insights-metric-grid, .insights-loading { gap: 8px; } .insight-metric-card { min-height: 127px; padding: 12px; } .insight-metric-card > strong { font-size: 21px; } .insights-toolbar { align-items: flex-start; } }
@media (prefers-reduced-motion: reduce) { .insights-loading span { animation: none; } }
```


## APPEND — root `README.md`

Append this section to the bottom of the existing root README. The four-backtick outer fence preserves the nested command examples.

````markdown
## Module 7 — Campus Intelligence

Module 7 replaces the `/insights` placeholder with campus-scoped, consent-based analytics and protected administrator / restaurant-partner views. The same dashboard component is available at `/insights`, `/admin/insights` and `/partner/insights`; server-side role guards protect the role-specific routes.

- Students explicitly opt in to CampusLoop discovery activity. Only allow-listed cuisine, meal-period, budget-bucket and restaurant-view dimensions are stored; raw search text is never sent to the analytics event endpoint.
- Students separately control Swiggy order-signal contribution from the Swiggy integration page. Swiggy signals are pseudonymous and campus-scoped using a one-way HMAC key. Existing older signals without a campus key are excluded until the student syncs again.
- Aggregated groups are suppressed unless at least five distinct contributors are represented. The dashboard distinguishes Swiggy dish-line signals, CampusLoop filter selections and Local Gems votes. None is presented as confirmed total sales.
- Demand outlook is a simple directional comparison of recent and previous contributed item units, not a trained model or guaranteed forecast.

Generate a separate 32-byte HMAC key for the backend:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Add it to `backend/.env` (backend only):

```env
ANALYTICS_HMAC_KEY=your-generated-base64-key
```

Install updated frontend dependencies from the repository root with `npm install` (Module 7 adds Recharts). Then run `npm run typecheck`, `npm test`, `npm run typecheck:api` and the dev servers. See `docs/MODULE-7.md` and `docs/MODULE-7-COPY-PASTE.md` for implementation and setup.
````

## APPEND — `backend/README.md`

Append this section to the backend README:

```markdown
## Campus Intelligence (Module 7)

The `/api/insights` routes require CampusLoop authentication. Set `ANALYTICS_HMAC_KEY` to a separate base64-encoded 32-byte random key before enabling analytics consent. Consent is opt-in; disabling it deletes that user's CampusLoop activity events. The Swiggy contribution consent remains separate, and new / re-synced Swiggy dish-line records receive a one-way `campusKey`.

The overview is scoped to the authenticated account's college and campus. Groups are suppressed below five distinct contributors. It reports contributed dish-line units, filter selections and Local Gems votes as separate signal types—not total orders or sales.
```

## 1. Configure the backend key

Run this command once:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copy the output into `backend/.env`:

```env
ANALYTICS_HMAC_KEY=PASTE_THE_GENERATED_VALUE_HERE
```

Keep this key stable and private. Do not commit `backend/.env`. It must be a separate 32-byte key, not your OpenAI or JWT secret.

## 2. Install and test

From the repository root:

```bash
npm install
npm run typecheck
npm test
```

Then run backend checks:

```bash
npm run typecheck:api
npm run build:api
```

Start MongoDB, backend and frontend in the usual three-terminal workflow.

## 3. Routes

- Student: `http://localhost:5173/insights`
- Admin: `http://localhost:5173/admin/insights`
- Restaurant partner: `http://localhost:5173/partner/insights`

Partner and administrator routes require those roles to be assigned to the account by an administrator. They cannot be selected through public registration.

## 4. API endpoints

- `GET /api/insights/consent`
- `PATCH /api/insights/consent` with `{ "enabled": true|false }`
- `POST /api/insights/events` — accepts approved dimensions only; raw search text is rejected.
- `GET /api/insights/overview?days=7|30`

All endpoints require a signed-in CampusLoop user. The overview is limited to the signed-in user's college and campus.

## 5. Data integrity

- A Swiggy `CampusFoodSignal` is a dish-line contribution, not a complete order count. The dashboard reports units / line signals and never claims these are restaurant sales.
- Existing Module 4 signals without `campusKey` are deliberately excluded. When a student manually syncs again, existing fingerprints are updated with the campus key.
- CampusLoop discovery events only store selected cuisine, meal-period, budget-bucket and restaurant-view dimensions. Raw query text is not sent.
- Local Gems votes indicate community interest, not purchases or verified restaurant partnerships.
- Each displayed aggregate group needs at least five distinct contributors.
- Forecasting is a directional 7-day comparison only, with confidence labels based on contributor count. It is not an ML forecasting model.

## 6. Role setup for local testing

Public registration creates student accounts only. To test the role-protected views, update a trusted account's role directly in MongoDB after registration:

```javascript
db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } })
db.users.updateOne({ email: "partner@example.com" }, { $set: { role: "partner" } })
```

Sign out and sign in again so the frontend fetches the updated role from the API. Do not expose role selection in public registration.

## 7. Git checkpoint

After verification:

```bash
git add .
git commit -m "module 7: campus intelligence"
git push
```


## Module 7 file manifest

| Action | Files | Count |
|---|---|---:|
| CREATE | New models, service, route, API, hook, pages, helper, test, docs | 12 |
| REPLACE | Existing schema, Swiggy route, API app, env example, package, app router, discovery pages, navbar | 10 |
| APPEND | Existing global CSS, root README, backend README | 3 |

**Important:** CSS and README changes are append-only. Do not overwrite existing content. You may also save this guide itself as `docs/MODULE-7-COPY-PASTE.md` so it stays with the repository.
