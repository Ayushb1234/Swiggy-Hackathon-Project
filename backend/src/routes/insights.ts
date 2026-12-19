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
  if (enabled) {
    res.json({ enabled, message: 'Campus activity contribution enabled. Only approved food-discovery categories will be aggregated.' }); return;
  }
  // Opting out must always work. Stored events can only be matched to a student while the key is configured.
  const canDelete = analyticsKeyIsValid();
  if (canDelete) await CampusActivityEvent.deleteMany({ contributorKey: activityContributorKey(req.user!._id.toString()) });
  res.json({ enabled, message: canDelete ? 'Campus activity contribution disabled and your contributed discovery events were deleted.' : 'Campus activity contribution disabled.' });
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
