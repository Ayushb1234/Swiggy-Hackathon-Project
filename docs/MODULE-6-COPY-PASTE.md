# CampusLoop Module 6 — Full Copy/Paste Guide

This module is applied to the **same existing CampusLoop repository**. Do not make a new repository and do not nest another project folder inside it.

## 0. Save a Git checkpoint first

From the CampusLoop root:

```bash
git add .
git commit -m "module 5: AI food assistant"
git push
```

If Module 5 has not been committed yet, commit your current working state with an appropriate message instead.

## 1. Change manifest

### CREATE these 9 source files

- `backend/src/models/RestaurantSuggestion.ts`
- `backend/src/models/RestaurantVote.ts`
- `backend/src/models/RestaurantComment.ts`
- `backend/src/routes/gems.ts`
- `src/lib/gemsApi.ts`
- `src/pages/LocalGemsPage.tsx`
- `src/pages/GemDetailPage.tsx`
- `src/pages/AdminGemsPage.tsx`
- `src/components/auth/AdminRoute.tsx`

### REPLACE these 4 source files

- `backend/src/app.ts`
- `src/app/App.tsx`
- `src/lib/api.ts`

### APPEND to this existing file

- `src/styles/globals.css` — append the complete Module 6 CSS section at the bottom. Do not erase the styles from Modules 1–5.

The documentation files `docs/MODULE-6.md`, `docs/MODULE-6-COPY-PASTE.md`, `README.md` and `backend/README.md` are also updated in the project snapshot.

## 2. How to copy the code

For each `CREATE` path, create the file in VS Code and paste the complete content below. For each `REPLACE` path, open the existing file, select all, and paste the complete content below. For the CSS section, scroll to the very bottom and append it.

No new npm packages are required for this module.

---

## CREATE: `backend/src/models/RestaurantSuggestion.ts`

```ts
import { Schema, model, models } from 'mongoose';

export const RESTAURANT_SUGGESTION_STATUSES = [
  'submitted',
  'under_review',
  'community_verified',
  'contact_pending',
  'partner_onboarding',
  'listed_on_swiggy',
  'not_proceeding',
] as const;

const restaurantSuggestionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, index: true },
    normalizedName: { type: String, required: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    address: { type: String, required: true, trim: true, maxlength: 250 },
    locality: { type: String, required: true, trim: true, maxlength: 120 },
    normalizedLocality: { type: String, required: true, maxlength: 120 },
    // Intentionally excluded from ordinary queries and public responses.
    contactPhonePrivate: { type: String, required: true, select: false },
    cuisines: { type: [String], default: [] },
    popularDishes: { type: [String], default: [] },
    priceMin: { type: Number, required: true, min: 0, max: 50000 },
    priceMax: { type: Number, required: true, min: 0, max: 50000 },
    mapsUrl: { type: String, default: '', maxlength: 500 },
    whyStudentsLove: { type: String, required: true, trim: true, maxlength: 600 },
    imageUrl: { type: String, default: '', maxlength: 1000 },
    college: { type: String, required: true, trim: true, maxlength: 120, index: true },
    campusLocation: { type: String, required: true, trim: true, maxlength: 120, index: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, select: false },
    status: {
      type: String,
      enum: [...RESTAURANT_SUGGESTION_STATUSES],
      default: 'submitted',
      index: true,
    },
    reviewNote: { type: String, default: '', maxlength: 1000, select: false },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', select: false },
    isHidden: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

// Prevent duplicate suggestions for the same campus, restaurant and locality.
restaurantSuggestionSchema.index(
  { college: 1, campusLocation: 1, normalizedName: 1, normalizedLocality: 1 },
  { unique: true, name: 'uniq_gem_campus_restaurant_locality' },
);
restaurantSuggestionSchema.index({ name: 'text', description: 'text', locality: 'text', cuisines: 'text' });

export const RestaurantSuggestion =
  models.RestaurantSuggestion || model('RestaurantSuggestion', restaurantSuggestionSchema);
```

## CREATE: `backend/src/models/RestaurantVote.ts`

```ts
import { Schema, model, models } from 'mongoose';

const restaurantVoteSchema = new Schema(
  {
    suggestion: { type: Schema.Types.ObjectId, ref: 'RestaurantSuggestion', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, select: false },
    voteType: { type: String, enum: ['support', 'would_order'], required: true },
  },
  { timestamps: true },
);

restaurantVoteSchema.index(
  { suggestion: 1, user: 1, voteType: 1 },
  { unique: true, name: 'uniq_gem_vote_per_user_and_type' },
);

export const RestaurantVote = models.RestaurantVote || model('RestaurantVote', restaurantVoteSchema);
```

## CREATE: `backend/src/models/RestaurantComment.ts`

```ts
import { Schema, model, models } from 'mongoose';

const restaurantCommentSchema = new Schema(
  {
    suggestion: { type: Schema.Types.ObjectId, ref: 'RestaurantSuggestion', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, select: false },
    authorName: { type: String, required: true, trim: true, maxlength: 80 },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    isHidden: { type: Boolean, default: false, index: true },
    hiddenBy: { type: Schema.Types.ObjectId, ref: 'User', select: false },
    hiddenAt: { type: Date, default: null },
  },
  { timestamps: true },
);

restaurantCommentSchema.index({ suggestion: 1, createdAt: -1 });

export const RestaurantComment = models.RestaurantComment || model('RestaurantComment', restaurantCommentSchema);
```

## CREATE: `backend/src/routes/gems.ts`

```ts
import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/requireAuth.js';
import { RestaurantSuggestion, RESTAURANT_SUGGESTION_STATUSES } from '../models/RestaurantSuggestion.js';
import { RestaurantVote } from '../models/RestaurantVote.js';
import { RestaurantComment } from '../models/RestaurantComment.js';

const router = Router();
const submissionLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false, message: { message: 'Submission limit reached. Try again later.' } });
const interactionLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 25, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many community actions. Please try again shortly.' } });
type VoteType = 'support' | 'would_order';
type SuggestionStatus = (typeof RESTAURANT_SUGGESTION_STATUSES)[number];

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next);
  };
}

function text(value: unknown, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function normalize(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function slugify(value: string) {
  return normalize(value).replace(/\s+/g, '-') || 'local-gem';
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validId(value: string) {
  return mongoose.Types.ObjectId.isValid(value);
}

function requireStudent(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'student') {
    res.status(403).json({ message: 'This action is available to student accounts.' });
    return;
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ message: 'Administrator access is required.' });
    return;
  }
  next();
}

async function publicSummaries(items: any[]) {
  if (!items.length) return [];
  const ids = items.map((item) => item._id);
  const [voteGroups, commentGroups] = await Promise.all([
    RestaurantVote.aggregate([
      { $match: { suggestion: { $in: ids } } },
      { $group: { _id: { suggestion: '$suggestion', voteType: '$voteType' }, count: { $sum: 1 } } },
    ]),
    RestaurantComment.aggregate([
      { $match: { suggestion: { $in: ids }, isHidden: false } },
      { $group: { _id: '$suggestion', count: { $sum: 1 } } },
    ]),
  ]);

  const votes = new Map<string, { support: number; wouldOrder: number }>();
  for (const group of voteGroups) {
    const id = String(group._id.suggestion);
    const current = votes.get(id) ?? { support: 0, wouldOrder: 0 };
    if (group._id.voteType === 'support') current.support = group.count;
    if (group._id.voteType === 'would_order') current.wouldOrder = group.count;
    votes.set(id, current);
  }
  const comments = new Map<string, number>(commentGroups.map((item: any) => [String(item._id), item.count]));

  return items.map((item) => {
    const id = String(item._id);
    const counts = votes.get(id) ?? { support: 0, wouldOrder: 0 };
    return {
      id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      address: item.address,
      locality: item.locality,
      cuisines: item.cuisines,
      popularDishes: item.popularDishes,
      priceMin: item.priceMin,
      priceMax: item.priceMax,
      mapsUrl: item.mapsUrl,
      whyStudentsLove: item.whyStudentsLove,
      imageUrl: item.imageUrl,
      college: item.college,
      campusLocation: item.campusLocation,
      status: item.status,
      supportCount: counts.support,
      wouldOrderCount: counts.wouldOrder,
      commentCount: comments.get(id) ?? 0,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  });
}

async function voteCounts(suggestionId: mongoose.Types.ObjectId) {
  const groups = await RestaurantVote.aggregate([
    { $match: { suggestion: suggestionId } },
    { $group: { _id: '$voteType', count: { $sum: 1 } } },
  ]);
  const result = { supportCount: 0, wouldOrderCount: 0 };
  for (const group of groups) {
    if (group._id === 'support') result.supportCount = group.count;
    if (group._id === 'would_order') result.wouldOrderCount = group.count;
  }
  return result;
}

// Public campus restaurant suggestions. Private contact numbers are never selected here.
router.get('/', asyncRoute(async (req, res) => {
  const q = text(req.query.q, 80);
  const locality = text(req.query.locality, 120);
  const college = text(req.query.college, 120);
  const campusLocation = text(req.query.campusLocation, 120);
  const filter: Record<string, any> = { isHidden: false, status: { $ne: 'not_proceeding' } };

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }, { locality: pattern }, { cuisines: pattern }, { popularDishes: pattern }];
  }
  if (locality) filter.locality = new RegExp(escapeRegex(locality), 'i');
  if (college) filter.college = college;
  if (campusLocation) filter.campusLocation = campusLocation;

  const items = await RestaurantSuggestion.find(filter).sort({ createdAt: -1 }).limit(40).lean();
  res.json({ suggestions: await publicSummaries(items), dataMode: 'community-submissions' });
}));

// Create a suggestion. The campus and submitter identity come from the signed-in account.
router.post('/', submissionLimiter, requireAuth, requireStudent, asyncRoute(async (req, res) => {
  const body = req.body ?? {};
  const name = text(body.name, 100);
  const description = text(body.description, 500);
  const address = text(body.address, 250);
  const locality = text(body.locality, 120);
  const phoneInput = text(body.contactPhone, 30);
  const phone = phoneInput.replace(/[\s().-]/g, '');
  const whyStudentsLove = text(body.whyStudentsLove, 600);
  const mapsUrl = text(body.mapsUrl, 500);
  const imageUrl = text(body.imageUrl, 1000);
  const cuisines = Array.isArray(body.cuisines) ? body.cuisines.map((item: unknown) => text(item, 40)).filter(Boolean).slice(0, 8) : [];
  const popularDishes = Array.isArray(body.popularDishes) ? body.popularDishes.map((item: unknown) => text(item, 50)).filter(Boolean).slice(0, 10) : [];
  const priceMin = Number(body.priceMin);
  const priceMax = Number(body.priceMax);

  if (name.length < 2 || description.length < 15 || address.length < 5 || locality.length < 2) {
    res.status(400).json({ message: 'Enter a restaurant name, a useful description, full address and locality.' }); return;
  }
  if (!/^\+?[1-9]\d{9,14}$/.test(phone)) {
    res.status(400).json({ message: 'Enter a valid contact number (10–15 digits). It will only be visible to authorised administrators.' }); return;
  }
  if (!cuisines.length || !popularDishes.length) {
    res.status(400).json({ message: 'Add at least one cuisine and one popular dish.' }); return;
  }
  if (!Number.isFinite(priceMin) || !Number.isFinite(priceMax) || priceMin < 0 || priceMax < priceMin || priceMax > 50000) {
    res.status(400).json({ message: 'Enter a valid approximate price range.' }); return;
  }
  if (whyStudentsLove.length < 15) {
    res.status(400).json({ message: 'Tell the community why students love this place (at least 15 characters).' }); return;
  }
  if (mapsUrl) {
    try {
      const url = new URL(mapsUrl);
      if (url.protocol !== 'https:') throw new Error('invalid');
    } catch {
      res.status(400).json({ message: 'The map link must be a valid HTTPS URL.' }); return;
    }
  }
  if (imageUrl) {
    try {
      const url = new URL(imageUrl);
      if (url.protocol !== 'https:') throw new Error('invalid');
    } catch {
      res.status(400).json({ message: 'The image link must be a valid HTTPS URL.' }); return;
    }
  }

  const user = req.user!;
  const normalizedName = normalize(name);
  const normalizedLocality = normalize(locality);
  const duplicate = await RestaurantSuggestion.findOne({
    college: user.college,
    campusLocation: user.campusLocation,
    normalizedName,
    normalizedLocality,
  }).select('name locality status').lean();
  if (duplicate) {
    res.status(409).json({
      message: 'A suggestion with this restaurant name and locality already exists for your campus.',
      duplicate: { name: duplicate.name, locality: duplicate.locality, status: duplicate.status },
    });
    return;
  }

  try {
    const suggestion = await RestaurantSuggestion.create({
      name,
      slug: `${slugify(name)}-${randomBytes(3).toString('hex')}`,
      normalizedName,
      description,
      address,
      locality,
      normalizedLocality,
      contactPhonePrivate: phone,
      cuisines,
      popularDishes,
      priceMin,
      priceMax,
      mapsUrl,
      whyStudentsLove,
      imageUrl,
      college: user.college,
      campusLocation: user.campusLocation,
      submittedBy: user._id,
    });
    res.status(201).json({ message: 'Restaurant suggestion submitted for community review.', suggestion: (await publicSummaries([suggestion.toObject()]))[0] });
  } catch (error: any) {
    if (error?.code === 11000) {
      res.status(409).json({ message: 'A similar restaurant suggestion was just submitted for this campus.' });
      return;
    }
    throw error;
  }
}));

router.get('/admin/comments', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const hidden = req.query.hidden === 'true';
  const comments = await RestaurantComment.find({ isHidden: hidden })
    .populate({ path: 'suggestion', select: 'name locality' })
    .sort({ createdAt: -1 }).limit(100).lean();
  res.json({ comments: comments.map((comment: any) => ({
    id: String(comment._id),
    text: comment.text,
    authorName: comment.authorName,
    isHidden: comment.isHidden,
    createdAt: comment.createdAt,
    suggestionId: comment.suggestion?._id ? String(comment.suggestion._id) : '',
    restaurantName: comment.suggestion?.name ?? 'Removed restaurant suggestion',
    locality: comment.suggestion?.locality ?? '',
  })) });
}));

router.get('/:id/comments', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ message: 'Invalid restaurant suggestion ID.' }); return; }
  const suggestion = await RestaurantSuggestion.findOne({ _id: req.params.id, isHidden: false }).select('_id').lean();
  if (!suggestion) { res.status(404).json({ message: 'Restaurant suggestion not found.' }); return; }
  const comments = await RestaurantComment.find({ suggestion: suggestion._id, isHidden: false })
    .sort({ createdAt: -1 }).limit(50).select('authorName text createdAt').lean();
  res.json({ comments: comments.map((comment) => ({ id: String(comment._id), authorName: comment.authorName, text: comment.text, createdAt: comment.createdAt })) });
}));

router.post('/:id/comments', interactionLimiter, requireAuth, requireStudent, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ message: 'Invalid restaurant suggestion ID.' }); return; }
  const textValue = text(req.body?.text, 500);
  if (textValue.length < 2) { res.status(400).json({ message: 'Write a comment of at least 2 characters.' }); return; }
  const suggestion = await RestaurantSuggestion.findOne({ _id: req.params.id, isHidden: false }).select('_id').lean();
  if (!suggestion) { res.status(404).json({ message: 'Restaurant suggestion not found.' }); return; }
  const comment = await RestaurantComment.create({ suggestion: suggestion._id, user: req.user!._id, authorName: req.user!.fullName, text: textValue });
  res.status(201).json({ comment: { id: String(comment._id), authorName: comment.authorName, text: comment.text, createdAt: comment.createdAt } });
}));

router.delete('/:id/comments/:commentId', requireAuth, asyncRoute(async (req, res) => {
  if (!validId(req.params.id) || !validId(req.params.commentId)) { res.status(400).json({ message: 'Invalid comment reference.' }); return; }
  const comment = await RestaurantComment.findOne({ _id: req.params.commentId, suggestion: req.params.id }).select('+user').lean();
  if (!comment) { res.status(404).json({ message: 'Comment not found.' }); return; }
  const isOwner = String(comment.user) === String(req.user!._id);
  if (!isOwner && req.user!.role !== 'admin') { res.status(403).json({ message: 'You can only remove your own comment.' }); return; }
  await RestaurantComment.deleteOne({ _id: comment._id });
  res.json({ message: 'Comment removed.' });
}));

router.get('/:id/my-votes', requireAuth, requireStudent, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ message: 'Invalid restaurant suggestion ID.' }); return; }
  const suggestion = await RestaurantSuggestion.findOne({ _id: req.params.id, isHidden: false }).select('_id').lean();
  if (!suggestion) { res.status(404).json({ message: 'Restaurant suggestion not found.' }); return; }
  const votes = await RestaurantVote.find({ suggestion: suggestion._id, user: req.user!._id }).select('voteType').lean();
  res.json({ votes: votes.map((vote) => vote.voteType) });
}));

router.post('/:id/vote', interactionLimiter, requireAuth, requireStudent, asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ message: 'Invalid restaurant suggestion ID.' }); return; }
  const voteType = req.body?.voteType as VoteType;
  if (!['support', 'would_order'].includes(voteType)) { res.status(400).json({ message: 'Choose support or would_order.' }); return; }
  const suggestion = await RestaurantSuggestion.findOne({ _id: req.params.id, isHidden: false }).select('_id').lean();
  if (!suggestion) { res.status(404).json({ message: 'Restaurant suggestion not found.' }); return; }

  const existing = await RestaurantVote.findOne({ suggestion: suggestion._id, user: req.user!._id, voteType }).select('_id').lean();
  let active: boolean;
  if (existing) {
    await RestaurantVote.deleteOne({ _id: existing._id });
    active = false;
  } else {
    try {
      await RestaurantVote.create({ suggestion: suggestion._id, user: req.user!._id, voteType });
      active = true;
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      active = true;
    }
  }
  res.json({ active, ...(await voteCounts(suggestion._id)) });
}));

// All /admin routes require an authenticated administrator.
router.use('/admin', requireAuth, requireAdmin);

router.get('/admin/suggestions', asyncRoute(async (req, res) => {
  const status = text(req.query.status, 40);
  const filter: Record<string, any> = { isHidden: false };
  if (status && RESTAURANT_SUGGESTION_STATUSES.includes(status as SuggestionStatus)) filter.status = status;
  const items = await RestaurantSuggestion.find(filter)
    .select('+contactPhonePrivate +reviewNote +submittedBy')
    .populate({ path: 'submittedBy', select: 'fullName email' })
    .sort({ createdAt: -1 }).limit(100).lean();
  const summaries = await publicSummaries(items);
  const byId = new Map(items.map((item: any) => [String(item._id), item]));
  res.json({ suggestions: summaries.map((summary) => {
    const original: any = byId.get(summary.id);
    const submitter = original?.submittedBy;
    return {
      ...summary,
      contactPhone: original?.contactPhonePrivate,
      reviewNote: original?.reviewNote ?? '',
      submittedBy: submitter && typeof submitter === 'object' ? { fullName: submitter.fullName, email: submitter.email } : null,
    };
  }) });
}));

router.patch('/admin/suggestions/:id/status', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ message: 'Invalid restaurant suggestion ID.' }); return; }
  const status = text(req.body?.status, 40) as SuggestionStatus;
  const reviewNote = text(req.body?.reviewNote, 1000);
  if (!RESTAURANT_SUGGESTION_STATUSES.includes(status)) { res.status(400).json({ message: 'Choose a valid review status.' }); return; }
  const suggestion = await RestaurantSuggestion.findById(req.params.id);
  if (!suggestion) { res.status(404).json({ message: 'Restaurant suggestion not found.' }); return; }
  suggestion.status = status;
  suggestion.reviewNote = reviewNote;
  suggestion.reviewedBy = req.user!._id;
  await suggestion.save();
  res.json({ message: 'Restaurant suggestion status updated.', status: suggestion.status });
}));

router.patch('/admin/comments/:commentId', asyncRoute(async (req, res) => {
  if (!validId(req.params.commentId)) { res.status(400).json({ message: 'Invalid comment ID.' }); return; }
  if (typeof req.body?.isHidden !== 'boolean') { res.status(400).json({ message: 'Provide isHidden as true or false.' }); return; }
  const comment = await RestaurantComment.findById(req.params.commentId);
  if (!comment) { res.status(404).json({ message: 'Comment not found.' }); return; }
  comment.isHidden = req.body.isHidden;
  comment.hiddenBy = req.body.isHidden ? req.user!._id : undefined;
  comment.hiddenAt = req.body.isHidden ? new Date() : null;
  await comment.save();
  res.json({ message: req.body.isHidden ? 'Comment hidden from public view.' : 'Comment restored.', isHidden: comment.isHidden });
}));

function csvCell(value: unknown) {
  let raw = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(raw)) raw = `'${raw}`;
  return `"${raw.replace(/"/g, '""')}"`;
}

router.get('/admin/export.csv', asyncRoute(async (_req, res) => {
  const items = await RestaurantSuggestion.find({ isHidden: false })
    .select('+contactPhonePrivate +reviewNote')
    .sort({ createdAt: -1 }).limit(5000).lean();
  const columns = ['name', 'college', 'campusLocation', 'locality', 'address', 'contactPhone', 'cuisines', 'popularDishes', 'priceMin', 'priceMax', 'status', 'whyStudentsLove', 'createdAt'];
  const rows = items.map((item: any) => [
    item.name, item.college, item.campusLocation, item.locality, item.address, item.contactPhonePrivate,
    (item.cuisines ?? []).join('; '), (item.popularDishes ?? []).join('; '), item.priceMin, item.priceMax,
    item.status, item.whyStudentsLove, item.createdAt?.toISOString?.() ?? item.createdAt,
  ]);
  const csv = [columns, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="campusloop-local-gems-leads.csv"');
  res.send(`\uFEFF${csv}`);
}));

router.get('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) { res.status(400).json({ message: 'Invalid restaurant suggestion ID.' }); return; }
  const item = await RestaurantSuggestion.findOne({ _id: req.params.id, isHidden: false, status: { $ne: 'not_proceeding' } }).lean();
  if (!item) { res.status(404).json({ message: 'Restaurant suggestion not found.' }); return; }
  const [summary] = await publicSummaries([item]);
  const [counts, commentCount] = await Promise.all([
    voteCounts(item._id),
    RestaurantComment.countDocuments({ suggestion: item._id, isHidden: false }),
  ]);
  res.json({ suggestion: { ...summary, ...counts, commentCount } });
}));

export default router;
```

## CREATE: `src/lib/gemsApi.ts`

```ts
import { apiRequest } from './api';

export type GemStatus =
  | 'submitted'
  | 'under_review'
  | 'community_verified'
  | 'contact_pending'
  | 'partner_onboarding'
  | 'listed_on_swiggy'
  | 'not_proceeding';

export type GemSuggestion = {
  id: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  locality: string;
  cuisines: string[];
  popularDishes: string[];
  priceMin: number;
  priceMax: number;
  mapsUrl: string;
  whyStudentsLove: string;
  imageUrl: string;
  college: string;
  campusLocation: string;
  status: GemStatus;
  supportCount: number;
  wouldOrderCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
};

export type GemComment = { id: string; authorName: string; text: string; createdAt: string };
export type GemSubmission = {
  name: string;
  description: string;
  address: string;
  locality: string;
  contactPhone: string;
  cuisines: string[];
  popularDishes: string[];
  priceMin: number;
  priceMax: number;
  mapsUrl: string;
  whyStudentsLove: string;
  imageUrl: string;
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export async function getGems(filters: { q?: string; locality?: string; college?: string; campusLocation?: string } = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const queryString = params.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return apiRequest<{ suggestions: GemSuggestion[]; dataMode: string }>(`/gems${suffix}`);
}

export async function getGem(id: string) {
  return apiRequest<{ suggestion: GemSuggestion }>(`/gems/${encodeURIComponent(id)}`);
}

export async function submitGem(token: string, data: GemSubmission) {
  return apiRequest<{ message: string; suggestion: GemSuggestion }>('/gems', { method: 'POST', token, body: data });
}

export async function getMyGemVotes(token: string, id: string) {
  return apiRequest<{ votes: Array<'support' | 'would_order'> }>(`/gems/${encodeURIComponent(id)}/my-votes`, { token });
}

export async function voteForGem(token: string, id: string, voteType: 'support' | 'would_order') {
  return apiRequest<{ active: boolean; supportCount: number; wouldOrderCount: number }>(`/gems/${encodeURIComponent(id)}/vote`, {
    method: 'POST', token, body: { voteType },
  });
}

export async function getGemComments(id: string) {
  return apiRequest<{ comments: GemComment[] }>(`/gems/${encodeURIComponent(id)}/comments`);
}

export async function addGemComment(token: string, id: string, text: string) {
  return apiRequest<{ comment: GemComment }>(`/gems/${encodeURIComponent(id)}/comments`, { method: 'POST', token, body: { text } });
}

export async function removeGemComment(token: string, id: string, commentId: string) {
  return apiRequest<{ message: string }>(`/gems/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE', token });
}

export type AdminGem = GemSuggestion & {
  contactPhone: string;
  reviewNote: string;
  submittedBy: { fullName: string; email: string } | null;
};

export async function getAdminGems(token: string, status = '') {
  const suffix = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest<{ suggestions: AdminGem[] }>(`/gems/admin/suggestions${suffix}`, { token });
}

export type AdminGemComment = {
  id: string;
  text: string;
  authorName: string;
  isHidden: boolean;
  createdAt: string;
  suggestionId: string;
  restaurantName: string;
  locality: string;
};

export async function getAdminGemComments(token: string, hidden = false) {
  return apiRequest<{ comments: AdminGemComment[] }>(`/gems/admin/comments?hidden=${hidden}`, { token });
}

export async function moderateGemComment(token: string, id: string, isHidden: boolean) {
  return apiRequest<{ message: string; isHidden: boolean }>(`/gems/admin/comments/${encodeURIComponent(id)}`, {
    method: 'PATCH', token, body: { isHidden },
  });
}

export async function updateGemStatus(token: string, id: string, status: GemStatus, reviewNote: string) {
  return apiRequest<{ message: string; status: GemStatus }>(`/gems/admin/suggestions/${encodeURIComponent(id)}/status`, {
    method: 'PATCH', token, body: { status, reviewNote },
  });
}

export async function downloadGemExport(token: string) {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/gems/admin/export.csv`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new Error('Cannot reach CampusLoop API. Check that the backend is running.');
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.message || `Export failed (${response.status}).`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'campusloop-local-gems-leads.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
```

## CREATE: `src/pages/LocalGemsPage.tsx`

```tsx
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, Plus, Search, Store, ThumbsUp, Utensils, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getGems, submitGem, type GemStatus, type GemSuggestion, type GemSubmission } from '../lib/gemsApi';

const emptyForm: GemSubmission = {
  name: '', description: '', address: '', locality: '', contactPhone: '', cuisines: [], popularDishes: [],
  priceMin: 50, priceMax: 200, mapsUrl: '', whyStudentsLove: '', imageUrl: '',
};

const statusLabels: Record<GemStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  community_verified: 'Community verified',
  contact_pending: 'Contact pending',
  partner_onboarding: 'Partner onboarding',
  listed_on_swiggy: 'Listed on Swiggy',
  not_proceeding: 'Not proceeding',
};

export function LocalGemsPage() {
  const { user, token } = useAuth();
  const [items, setItems] = useState<GemSuggestion[]>([]);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<GemSubmission>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getGems({ q: search, college: user?.college, campusLocation: user?.campusLocation });
      setItems(result.suggestions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Local Gems.');
    } finally {
      setLoading(false);
    }
  }, [search, user?.college, user?.campusLocation]);

  useEffect(() => { void load(); }, [load]);

  function update<K extends keyof GemSubmission>(key: K, value: GemSubmission[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const result = await submitGem(token, form);
      setSuccess(result.message);
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit this restaurant.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="gems-page page-container">
      <section className="gems-hero">
        <div className="gems-hero-copy">
          <span className="eyebrow"><Store size={13} /> CAMPUS-POWERED FOOD DISCOVERY</span>
          <h1>Know a hidden food gem?<br /><em>Put it on the map.</em></h1>
          <p>Your favourite local spots deserve to be discovered. Share the places students love and help your campus find its next food favourite.</p>
          <div className="gems-hero-actions">
            <button className="button button-primary" type="button" onClick={() => setShowForm((value) => !value)}>
              <Plus size={16} /> Suggest a restaurant
            </button>
            {user?.role === 'admin' && <Link className="button button-outline" to="/admin/local-gems">Open review dashboard</Link>}
          </div>
          <div className="gems-hero-note"><BadgeCheck size={14} /> Community suggestions are reviewed before being marked verified.</div>
        </div>
        <div className="gems-hero-art" aria-hidden="true">
          <div className="gems-art-main"><Store size={62} /><span>LOCAL FAVOURITE</span></div>
          <div className="gems-art-pin"><MapPin size={19} /><span>Hidden near you</span></div>
          <div className="gems-art-sticker">Good food<br />travels by word<br />of mouth.</div>
        </div>
      </section>

      {error && <div className="form-alert" role="alert">{error}</div>}
      {success && <div className="form-success" role="status">{success}</div>}

      {showForm && (
        <section className="gems-form-panel" id="suggest-restaurant">
          <div className="section-heading">
            <div><span className="eyebrow">COMMUNITY SUBMISSION</span><h2>Suggest a local favourite</h2><p>Contact details are private and visible only to authorised CampusLoop administrators.</p></div>
            <button type="button" className="button button-ghost button-small" onClick={() => setShowForm(false)}>Close</button>
          </div>
          {!user ? (
            <div className="gems-signin-callout"><p>Sign in with your student account to submit a restaurant for your campus.</p><Link className="button button-primary" to="/login">Sign in to continue</Link></div>
          ) : user.role !== 'student' ? (
            <div className="gems-signin-callout"><p>Restaurant suggestions can be submitted from student accounts.</p></div>
          ) : (
            <form className="gems-form" onSubmit={handleSubmit}>
              <label className="field-label">Restaurant / shop name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="e.g. Sharma Ji Dosa Corner" /></label>
              <label className="field-label">Short description<input required minLength={15} maxLength={500} value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="What kind of place is it?" /></label>
              <div className="form-two-col">
                <label className="field-label">Locality<input required value={form.locality} onChange={(e) => update('locality', e.target.value)} placeholder="e.g. Patia" /></label>
                <label className="field-label">Private contact number<input required type="tel" value={form.contactPhone} onChange={(e) => update('contactPhone', e.target.value)} placeholder="Restaurant contact number" /></label>
              </div>
              <label className="field-label">Full address<textarea required rows={2} value={form.address} onChange={(e) => update('address', e.target.value)} placeholder="Street, landmark, locality, city" /></label>
              <div className="form-two-col">
                <label className="field-label">Cuisines (comma-separated)<input required value={form.cuisines.join(', ')} onChange={(e) => update('cuisines', e.target.value.split(',').map((v) => v.trim()).filter(Boolean))} placeholder="South Indian, Chinese" /></label>
                <label className="field-label">Popular dishes (comma-separated)<input required value={form.popularDishes.join(', ')} onChange={(e) => update('popularDishes', e.target.value.split(',').map((v) => v.trim()).filter(Boolean))} placeholder="Masala dosa, idli" /></label>
              </div>
              <div className="form-two-col">
                <label className="field-label">Minimum budget (₹)<input required type="number" min={0} max={50000} value={form.priceMin} onChange={(e) => update('priceMin', Number(e.target.value))} /></label>
                <label className="field-label">Maximum budget (₹)<input required type="number" min={0} max={50000} value={form.priceMax} onChange={(e) => update('priceMax', Number(e.target.value))} /></label>
              </div>
              <label className="field-label">Why do students love this place?<textarea required minLength={15} maxLength={600} rows={3} value={form.whyStudentsLove} onChange={(e) => update('whyStudentsLove', e.target.value)} placeholder="Tell the campus what makes it special..." /></label>
              <div className="form-two-col">
                <label className="field-label">Google Maps link (optional)<input type="url" value={form.mapsUrl} onChange={(e) => update('mapsUrl', e.target.value)} placeholder="https://maps.google.com/..." /></label>
                <label className="field-label">Food photo URL (optional)<input type="url" value={form.imageUrl} onChange={(e) => update('imageUrl', e.target.value)} placeholder="https://..." /></label>
              </div>
              <div className="gems-private-note"><BadgeCheck size={15} /> Your contact number is not shown publicly. It is only available to authorised reviewers for verification.</div>
              <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit restaurant for review'} <ArrowRight size={15} /></button>
            </form>
          )}
        </section>
      )}

      <section className="gems-list-section">
        <div className="section-heading">
          <div><span className="eyebrow">THE CAMPUS COMMUNITY LIST</span><h2>Local gems worth knowing</h2><p>Student-submitted discoveries. A suggestion is not an official restaurant partnership.</p></div>
          <div className="gems-search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') setSearch(query.trim()); }} placeholder="Search restaurants or dishes" /><button type="button" onClick={() => setSearch(query.trim())}>Search</button></div>
        </div>
        {loading ? <div className="gems-empty-state">Loading campus suggestions…</div> : items.length ? (
          <div className="gems-grid">{items.map((item) => <GemCard key={item.id} item={item} />)}</div>
        ) : (
          <div className="gems-empty-state"><div><Store size={26} /></div><h3>No local gems submitted yet</h3><p>Be the first student to introduce your campus to a hidden food favourite.</p><button className="button button-secondary" type="button" onClick={() => setShowForm(true)}>Suggest the first restaurant</button></div>
        )}
      </section>
      <div className="gems-footnote"><Utensils size={14} /> Popularity counts represent CampusLoop community actions, not Swiggy orders or verified sales.</div>
    </div>
  );
}

function GemCard({ item }: { item: GemSuggestion }) {
  return (
    <article className="gem-card">
      <Link to={`/gems/${item.id}`} className="gem-card-image" aria-label={`View ${item.name}`}>
        {item.imageUrl ? <img src={item.imageUrl} alt={`${item.name} food`} loading="lazy" /> : <div className="gem-image-placeholder"><Store size={36} /><span>LOCAL FOOD GEM</span></div>}
        <span className={`gem-status gem-status-${item.status}`}>{statusLabels[item.status]}</span>
      </Link>
      <div className="gem-card-body">
        <div className="gem-card-title-row"><div><h3><Link to={`/gems/${item.id}`}>{item.name}</Link></h3><span><MapPin size={12} /> {item.locality}</span></div><strong className="gem-price">₹{item.priceMin}–{item.priceMax}</strong></div>
        <p>{item.description}</p>
        <div className="gem-chip-row">{item.cuisines.slice(0, 3).map((cuisine) => <span key={cuisine}>{cuisine}</span>)}</div>
        <div className="gem-card-stats"><span><ThumbsUp size={13} /> {item.supportCount} supports</span><span><Wallet size={13} /> {item.wouldOrderCount} would order</span><span><MessageCircle size={13} /> {item.commentCount}</span></div>
        <Link className="gem-card-link" to={`/gems/${item.id}`}>Explore this place <ArrowRight size={14} /></Link>
      </div>
    </article>
  );
}
```

## CREATE: `src/pages/GemDetailPage.tsx`

```tsx
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, ExternalLink, MapPin, MessageCircle, Send, ThumbsUp, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addGemComment, getGem, getGemComments, getMyGemVotes, voteForGem, type GemComment, type GemStatus, type GemSuggestion } from '../lib/gemsApi';

const statusLabels: Record<GemStatus, string> = {
  submitted: 'Submitted', under_review: 'Under review', community_verified: 'Community verified',
  contact_pending: 'Contact pending', partner_onboarding: 'Partner onboarding', listed_on_swiggy: 'Listed on Swiggy', not_proceeding: 'Not proceeding',
};

export function GemDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [item, setItem] = useState<GemSuggestion | null>(null);
  const [comments, setComments] = useState<GemComment[]>([]);
  const [myVotes, setMyVotes] = useState<Array<'support' | 'would_order'>>([]);
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyVote, setBusyVote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [gemResult, commentResult] = await Promise.all([getGem(id), getGemComments(id)]);
      setItem(gemResult.suggestion);
      setComments(commentResult.comments);
      if (token && user?.role === 'student') {
        const voteResult = await getMyGemVotes(token, id);
        setMyVotes(voteResult.votes);
      } else setMyVotes([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this restaurant suggestion.');
    } finally {
      setLoading(false);
    }
  }, [id, token, user?.role]);

  useEffect(() => { void load(); }, [load]);

  async function handleVote(voteType: 'support' | 'would_order') {
    if (!token) { navigate('/login', { state: { from: `/gems/${id}` } }); return; }
    setBusyVote(voteType);
    setError('');
    try {
      const result = await voteForGem(token, id, voteType);
      setMyVotes((current) => result.active ? [...new Set([...current, voteType])] : current.filter((value) => value !== voteType));
      setItem((current) => current ? { ...current, supportCount: result.supportCount, wouldOrderCount: result.wouldOrderCount } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your response.');
    } finally {
      setBusyVote('');
    }
  }

  async function handleComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) { navigate('/login', { state: { from: `/gems/${id}` } }); return; }
    setSending(true);
    setError('');
    try {
      const result = await addGemComment(token, id, commentText);
      setComments((current) => [result.comment, ...current]);
      setCommentText('');
      setItem((current) => current ? { ...current, commentCount: current.commentCount + 1 } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post your comment.');
    } finally {
      setSending(false);
    }
  }

  if (loading) return <div className="page-container gems-detail-loading">Loading restaurant details…</div>;
  if (error && !item) return <div className="page-container gems-detail-loading"><div className="form-alert">{error}</div><Link className="button button-outline" to="/gems">Back to Local Gems</Link></div>;
  if (!item) return null;

  return (
    <div className="page-container gem-detail-page">
      <Link to="/gems" className="gems-back-link"><ArrowLeft size={15} /> Back to Local Gems</Link>
      {error && <div className="form-alert" role="alert">{error}</div>}
      <section className="gem-detail-hero">
        <div className="gem-detail-visual">
          {item.imageUrl ? <img src={item.imageUrl} alt={`${item.name} restaurant`} /> : <div className="gem-image-placeholder gem-image-placeholder-large"><StoreIcon /></div>}
        </div>
        <div className="gem-detail-copy">
          <span className={`gem-status gem-status-${item.status}`}>{statusLabels[item.status]}</span>
          <span className="eyebrow">STUDENT-SUBMITTED LOCAL GEM</span>
          <h1>{item.name}</h1>
          <p>{item.description}</p>
          <div className="gem-detail-meta"><span><MapPin size={15} /> {item.address}</span><span><Wallet size={15} /> Approx. ₹{item.priceMin}–₹{item.priceMax}</span></div>
          <div className="gem-chip-row">{item.cuisines.map((cuisine) => <span key={cuisine}>{cuisine}</span>)}</div>
          <div className="gem-detail-actions">
            <button type="button" className={`button ${myVotes.includes('support') ? 'button-primary' : 'button-outline'}`} disabled={busyVote !== ''} onClick={() => void handleVote('support')}><ThumbsUp size={15} /> {myVotes.includes('support') ? 'Supported' : 'I support this'} · {item.supportCount}</button>
            <button type="button" className={`button ${myVotes.includes('would_order') ? 'button-primary' : 'button-outline'}`} disabled={busyVote !== ''} onClick={() => void handleVote('would_order')}>{myVotes.includes('would_order') ? 'Would order ✓' : 'I would order'} · {item.wouldOrderCount}</button>
            {item.mapsUrl && <a className="button button-secondary" href={item.mapsUrl} target="_blank" rel="noreferrer">Map <ExternalLink size={14} /></a>}
          </div>
          <p className="gem-detail-disclaimer"><BadgeCheck size={14} /> Community support is not proof of sales, business verification or a Swiggy partnership.</p>
        </div>
      </section>
      <section className="gem-detail-lower">
        <div className="gem-detail-info-card"><span className="eyebrow">THE COMMUNITY SAYS</span><h2>Why students love it</h2><p>{item.whyStudentsLove}</p><h3>Popular dishes</h3><div className="gem-dish-list">{item.popularDishes.map((dish) => <span key={dish}>{dish}</span>)}</div><div className="gem-campus-label">Suggested for {item.college} · {item.campusLocation}</div></div>
        <div className="gem-comments-card">
          <div className="section-heading"><div><span className="eyebrow">CAMPUS CONVERSATION</span><h2>Community comments</h2></div><span className="gem-comment-count"><MessageCircle size={14} /> {comments.length}</span></div>
          <form className="gem-comment-form" onSubmit={handleComment}><textarea rows={2} maxLength={500} value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder={user ? 'Share a helpful note about this place…' : 'Sign in to join the conversation'} /><button className="button button-primary button-small" type="submit" disabled={sending || commentText.trim().length < 2}>{sending ? 'Posting…' : 'Post'} <Send size={13} /></button></form>
          <div className="gem-comments-list">{comments.length ? comments.map((comment) => <article className="gem-comment" key={comment.id}><div className="gem-comment-avatar">{comment.authorName.slice(0, 1).toUpperCase()}</div><div><strong>{comment.authorName}</strong><time>{new Date(comment.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</time><p>{comment.text}</p></div></article>) : <p className="gem-no-comments">No comments yet. Start a useful conversation.</p>}</div>
        </div>
      </section>
    </div>
  );
}

function StoreIcon() {
  return <div className="gem-store-illustration"><span>LOCAL FOOD GEM</span><strong>Good food.<br />Great stories.</strong></div>;
}
```

## CREATE: `src/pages/AdminGemsPage.tsx`

```tsx
import { useCallback, useEffect, useState } from 'react';
import { Download, Filter, MapPin, MessageSquare, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  downloadGemExport, getAdminGemComments, getAdminGems, moderateGemComment, updateGemStatus,
  type AdminGem, type AdminGemComment, type GemStatus,
} from '../lib/gemsApi';

const statuses: Array<{ value: GemStatus; label: string }> = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'community_verified', label: 'Community verified' },
  { value: 'contact_pending', label: 'Contact pending' },
  { value: 'partner_onboarding', label: 'Partner onboarding' },
  { value: 'listed_on_swiggy', label: 'Listed on Swiggy' },
  { value: 'not_proceeding', label: 'Not proceeding' },
];

export function AdminGemsPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<AdminGem[]>([]);
  const [comments, setComments] = useState<AdminGemComment[]>([]);
  const [filter, setFilter] = useState('');
  const [view, setView] = useState<'leads' | 'comments'>('leads');
  const [showHidden, setShowHidden] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { status: GemStatus; note: string }>>({});
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const result = await getAdminGems(token, filter);
      setItems(result.suggestions);
      setDrafts((current) => {
        const next = { ...current };
        for (const item of result.suggestions) next[item.id] = { status: item.status, note: item.reviewNote || '' };
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load restaurant leads.');
    } finally {
      setLoading(false);
    }
  }, [token, filter]);

  const loadComments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const result = await getAdminGemComments(token, showHidden);
      setComments(result.comments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load community comments.');
    } finally {
      setLoading(false);
    }
  }, [token, showHidden]);

  useEffect(() => { if (view === 'leads') void load(); else void loadComments(); }, [view, load, loadComments]);

  async function save(item: AdminGem) {
    if (!token) return;
    const draft = drafts[item.id];
    if (!draft) return;
    setBusyId(item.id);
    setError('');
    setSuccess('');
    try {
      await updateGemStatus(token, item.id, draft.status, draft.note);
      setSuccess(`${item.name}: review status updated.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this restaurant.');
    } finally {
      setBusyId('');
    }
  }

  async function exportCsv() {
    if (!token) return;
    setExporting(true);
    setError('');
    try { await downloadGemExport(token); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not export leads.'); }
    finally { setExporting(false); }
  }

  async function moderate(comment: AdminGemComment) {
    if (!token) return;
    setBusyId(comment.id);
    setError('');
    setSuccess('');
    try {
      await moderateGemComment(token, comment.id, !comment.isHidden);
      setSuccess(comment.isHidden ? 'Comment restored.' : 'Comment hidden from public view.');
      await loadComments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not moderate this comment.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="page-container gems-admin-page">
      <section className="gems-admin-hero"><div><span className="eyebrow"><ShieldCheck size={13} /> ADMINISTRATION</span><h1>Local Gems review desk</h1><p>Verify community-submitted restaurant leads, review private contact details and moderate comments.</p></div><button className="button button-primary" type="button" onClick={() => void exportCsv()} disabled={exporting}><Download size={16} /> {exporting ? 'Preparing export…' : 'Export restaurant leads'}</button></section>
      {error && <div className="form-alert" role="alert">{error}</div>}
      {success && <div className="form-success" role="status">{success}</div>}
      <div className="gems-admin-tabs"><button type="button" className={view === 'leads' ? 'active' : ''} onClick={() => setView('leads')}><Store size={15} /> Restaurant leads</button><button type="button" className={view === 'comments' ? 'active' : ''} onClick={() => setView('comments')}><MessageSquare size={15} /> Comment moderation</button></div>
      {view === 'leads' ? <>
        <section className="gems-admin-toolbar"><div className="gems-admin-count"><Store size={18} /><strong>{items.length}</strong><span>suggestions shown (maximum 100)</span></div><label><Filter size={14} /><select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All statuses</option>{statuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select></label><button className="button button-outline button-small" onClick={() => void load()} type="button"><RefreshCw size={13} /> Refresh</button></section>
        {loading ? <div className="gems-empty-state">Loading restaurant leads…</div> : items.length ? <div className="gems-admin-list">{items.map((item) => {
          const draft = drafts[item.id] ?? { status: item.status, note: item.reviewNote || '' };
          return <article className="gems-admin-card" key={item.id}>
            <div className="gems-admin-card-main"><div><span className={`gem-status gem-status-${item.status}`}>{statuses.find((s) => s.value === item.status)?.label ?? item.status}</span><h2>{item.name}</h2><p>{item.description}</p><div className="gem-detail-meta"><span><MapPin size={13} /> {item.address}, {item.locality}</span><span>₹{item.priceMin}–₹{item.priceMax}</span></div><div className="gem-chip-row">{item.cuisines.map((cuisine) => <span key={cuisine}>{cuisine}</span>)}</div></div><div className="gems-private-contact"><small>PRIVATE CONTACT · ADMIN ONLY</small><strong>{item.contactPhone}</strong><span>{item.submittedBy?.fullName || 'Student'} · {item.submittedBy?.email || 'Account unavailable'}</span></div></div>
            <div className="gems-admin-signals"><span>{item.supportCount} community supports</span><span>{item.wouldOrderCount} would order</span><span>{item.commentCount} comments</span><span>{item.college} · {item.campusLocation}</span></div>
            <div className="gems-admin-controls"><label className="field-label">Review status<select value={draft.status} onChange={(e) => setDrafts((current) => ({ ...current, [item.id]: { ...draft, status: e.target.value as GemStatus } }))}>{statuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select></label><label className="field-label">Internal review note (not public)<input value={draft.note} maxLength={1000} onChange={(e) => setDrafts((current) => ({ ...current, [item.id]: { ...draft, note: e.target.value } }))} placeholder="Add a verification or follow-up note" /></label><button className="button button-primary button-small" type="button" disabled={busyId === item.id} onClick={() => void save(item)}>{busyId === item.id ? 'Saving…' : 'Save review'}</button></div>
          </article>;
        })}</div> : <div className="gems-empty-state"><div><Store size={26} /></div><h3>No restaurant leads in this view</h3><p>New student submissions will appear here for review.</p></div>}
      </> : <>
        <section className="gems-admin-toolbar"><div className="gems-admin-count"><MessageSquare size={18} /><strong>{comments.length}</strong><span>comments shown (maximum 100)</span></div><label className="gems-hidden-toggle"><input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /> Show hidden comments</label><button className="button button-outline button-small" type="button" onClick={() => void loadComments()}><RefreshCw size={13} /> Refresh</button></section>
        {loading ? <div className="gems-empty-state">Loading community comments…</div> : comments.length ? <div className="gems-admin-comments">{comments.map((comment) => <article className="gems-admin-comment" key={comment.id}><div><strong>{comment.authorName}</strong><span>{comment.restaurantName} · {comment.locality}</span><p>{comment.text}</p><time>{new Date(comment.createdAt).toLocaleString('en-IN')}</time></div><button type="button" className="button button-outline button-small" disabled={busyId === comment.id} onClick={() => void moderate(comment)}>{busyId === comment.id ? 'Saving…' : comment.isHidden ? 'Restore comment' : 'Hide comment'}</button></article>)}</div> : <div className="gems-empty-state"><div><MessageSquare size={26} /></div><h3>No comments in this view</h3><p>Community comments will appear here for moderation.</p></div>}
      </>}
      <p className="gems-admin-privacy"><ShieldCheck size={14} /> This dashboard displays private restaurant contact information. Access should be restricted to authorised reviewers and used only for restaurant verification with consent.</p>
    </div>
  );
}
```

## CREATE: `src/components/auth/AdminRoute.tsx`

```tsx
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function AdminRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <div className="route-loading">Checking administrator access…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== 'admin') return <Navigate to="/gems" replace />;
  return <Outlet />;
}
```

## REPLACE: `backend/src/app.ts`

```ts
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

## REPLACE: `src/app/App.tsx`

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
import { AiAssistantPage } from '../pages/AiAssistantPage';
import { LocalGemsPage } from '../pages/LocalGemsPage';
import { GemDetailPage } from '../pages/GemDetailPage';
import { AdminGemsPage } from '../pages/AdminGemsPage';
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
          <Route path="insights" element={<ComingSoonPage moduleName="Module 7 — Campus Intelligence" />} />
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
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
```

## REPLACE: `src/lib/api.ts`

```ts
export type StudentPreferences = {
  foodType: 'all' | 'vegetarian' | 'non-vegetarian';
  cuisines: string[];
  budgetPerMeal: number;
  dietaryPreferences: string[];
  favouriteRestaurants: string[];
  preferredMealPeriods: string[];
};

export type StudentUser = {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'admin' | 'partner';
  college: string;
  campusLocation: string;
  studentVerified: boolean;
  onboardingCompleted: boolean;
  preferences: StudentPreferences;
  createdAt?: string;
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export async function apiRequest<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  token?: string | null;
  body?: unknown;
} = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error('Cannot reach CampusLoop API. Check that the backend is running on port 4000.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status}).`);
  return payload as T;
}
```

## APPEND: `src/styles/globals.css`

Scroll to the bottom of the existing stylesheet and append this section. Do not replace the whole stylesheet.

```css
/* Module 6 — Local Gems */
.gems-page { padding-block: 40px 76px; }
.gems-hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 34px; align-items: center; min-height: 360px; padding: 48px 54px; overflow: hidden; border: 1px solid #f1e5dd; border-radius: 24px; background: linear-gradient(120deg, #fff9f4 0%, #fff 58%, #fff1e7 100%); }
.gems-hero-copy h1, .gems-admin-hero h1 { margin: 0; color: #29282b; font: 850 clamp(34px, 4.2vw, 52px)/1.08 'Manrope', sans-serif; letter-spacing: -2px; }
.gems-hero-copy h1 em { color: #f05b25; font-style: normal; }
.gems-hero-copy > p, .gems-admin-hero p { max-width: 560px; margin: 17px 0 21px; color: #85858d; font-size: 13px; line-height: 1.8; }
.gems-hero-copy .eyebrow { display: flex; align-items: center; gap: 7px; color: #c47d5f; }
.gems-hero-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.gems-hero-note { display: flex; align-items: center; gap: 7px; margin-top: 18px; color: #9b8d84; font-size: 10px; }
.gems-hero-note svg { color: #2c9a62; }
.gems-hero-art { position: relative; min-height: 260px; display: grid; place-items: center; }
.gems-art-main { display: grid; width: 205px; height: 205px; place-content: center; justify-items: center; gap: 10px; border: 1px solid #f2c7ad; border-radius: 42% 58% 56% 44% / 49% 44% 56% 51%; color: #fff; background: radial-gradient(circle at 30% 20%, #ffad7f, #f15a24 67%); box-shadow: 0 24px 55px rgba(208, 91, 41, .19); transform: rotate(-7deg); }
.gems-art-main span { font-size: 9px; font-weight: 900; letter-spacing: .15em; }
.gems-art-pin { position: absolute; top: 20px; left: 8%; display: flex; align-items: center; gap: 8px; padding: 11px 14px; border: 1px solid #f0e7df; border-radius: 12px; color: #d85b2b; background: white; box-shadow: 0 12px 28px rgba(45, 30, 19, .07); font-size: 10px; font-weight: 800; transform: rotate(-5deg); }
.gems-art-sticker { position: absolute; right: 4%; bottom: 20px; display: grid; width: 112px; height: 112px; place-content: center; border: 1px dashed #e7a77f; border-radius: 50%; color: #a85a34; background: #fffaf5; text-align: center; font: 800 12px/1.35 'Manrope', sans-serif; transform: rotate(8deg); }
.gems-form-panel, .gem-detail-info-card, .gem-comments-card { margin-top: 28px; padding: 27px; border: 1px solid #eee9e4; border-radius: 18px; background: white; box-shadow: 0 12px 34px rgba(40, 30, 20, .035); }
.gems-form-panel .section-heading h2, .gem-comments-card .section-heading h2 { margin: 0; color: #303036; font: 800 23px 'Manrope', sans-serif; }
.gems-form-panel .section-heading p { margin: 7px 0 0; color: #8d8e95; font-size: 11px; }
.gems-form { display: grid; gap: 15px; }
.gems-form .field-label textarea, .gem-comment-form textarea { width: 100%; min-height: 78px; padding: 12px 13px; border: 1px solid #e9e5e1; border-radius: 10px; outline: none; color: #303137; background: white; font: 500 11px/1.6 'Inter', sans-serif; resize: vertical; }
.gems-form .field-label textarea:focus, .gem-comment-form textarea:focus { border-color: #ffad8a; box-shadow: 0 0 0 3px rgba(255,90,31,.09); }
.gems-form .field-label input[type=number] { appearance: textfield; }
.gems-private-note { display: flex; align-items: flex-start; gap: 8px; padding: 12px; border: 1px solid #d9eee0; border-radius: 10px; color: #45835d; background: #f5fbf6; font-size: 10px; line-height: 1.6; }
.gems-private-note svg { flex: 0 0 auto; }
.gems-signin-callout { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 15px; padding: 18px; border-radius: 12px; background: #fff8f3; }
.gems-signin-callout p { margin: 0; color: #797980; font-size: 11px; }
.gems-list-section { margin-top: 56px; }
.gems-search { display: flex; min-width: 280px; align-items: center; gap: 8px; padding: 4px 5px 4px 12px; border: 1px solid #eae6e2; border-radius: 10px; color: #9b9ba1; background: white; }
.gems-search input { width: 100%; min-width: 0; height: 34px; border: 0; outline: 0; color: #444; font-size: 10px; }
.gems-search button { min-height: 33px; padding: 0 13px; border: 0; border-radius: 7px; color: white; background: #f15a24; font-size: 9px; font-weight: 800; cursor: pointer; }
.gems-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
.gem-card { min-width: 0; overflow: hidden; border: 1px solid #eee9e4; border-radius: 16px; background: white; transition: transform .18s, box-shadow .18s; }
.gem-card:hover { transform: translateY(-3px); box-shadow: 0 14px 34px rgba(42, 30, 20, .07); }
.gem-card-image { position: relative; display: block; height: 170px; overflow: hidden; background: #fff3e9; }
.gem-card-image img { width: 100%; height: 100%; object-fit: cover; transition: transform .3s; }
.gem-card:hover .gem-card-image img { transform: scale(1.04); }
.gem-image-placeholder { display: grid; width: 100%; height: 100%; place-content: center; justify-items: center; gap: 8px; color: #e76a37; background: radial-gradient(circle at 30% 30%, #fff, #ffe9db); }
.gem-image-placeholder span { color: #b77b5b; font-size: 8px; font-weight: 900; letter-spacing: .17em; }
.gem-status { display: inline-flex; width: fit-content; align-items: center; padding: 5px 8px; border-radius: 6px; color: #84673d; background: #fff3dc; font-size: 8px; font-weight: 850; }
.gem-card-image .gem-status { position: absolute; bottom: 11px; left: 11px; }
.gem-status-community_verified, .gem-status-listed_on_swiggy { color: #23794f; background: #e6f6ed; }
.gem-status-under_review, .gem-status-contact_pending { color: #93652f; background: #fff1d9; }
.gem-status-partner_onboarding { color: #7252a2; background: #f1eafb; }
.gem-status-not_proceeding { color: #9f4a44; background: #fff0ef; }
.gem-card-body { display: grid; gap: 11px; padding: 16px; }
.gem-card-title-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.gem-card-title-row h3 { margin: 0 0 5px; color: #34343a; font: 800 15px 'Manrope', sans-serif; }
.gem-card-title-row h3 a { color: inherit; }
.gem-card-title-row > div > span { display: flex; align-items: center; gap: 4px; color: #92929a; font-size: 9px; }
.gem-price { color: #4f855f; font-size: 10px; white-space: nowrap; }
.gem-card-body > p { display: -webkit-box; overflow: hidden; min-height: 33px; margin: 0; color: #85858d; font-size: 10px; line-height: 1.65; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.gem-chip-row { display: flex; flex-wrap: wrap; gap: 5px; }
.gem-chip-row span, .gem-dish-list span { padding: 5px 8px; border-radius: 6px; color: #777780; background: #f5f3f1; font-size: 8px; font-weight: 750; }
.gem-card-stats { display: flex; flex-wrap: wrap; gap: 10px; padding-top: 10px; border-top: 1px solid #f1eeeb; }
.gem-card-stats span { display: inline-flex; align-items: center; gap: 4px; color: #85858c; font-size: 8px; }
.gem-card-stats svg { color: #df764e; }
.gem-card-link { display: flex; align-items: center; justify-content: space-between; color: #e45b27; font-size: 9px; font-weight: 850; }
.gems-empty-state { display: grid; min-height: 245px; place-content: center; justify-items: center; gap: 10px; padding: 30px; border: 1px dashed #e7ddd5; border-radius: 16px; color: #8c8c93; background: #fffdfa; text-align: center; }
.gems-empty-state > div { display: grid; width: 52px; height: 52px; place-items: center; border-radius: 15px; color: #e76b3a; background: #fff0e7; }
.gems-empty-state h3 { margin: 4px 0 0; color: #45454b; font: 800 17px 'Manrope', sans-serif; }
.gems-empty-state p { max-width: 400px; margin: 0 0 7px; font-size: 10px; line-height: 1.65; }
.gems-footnote, .gems-admin-privacy { display: flex; align-items: flex-start; gap: 7px; margin-top: 20px; color: #a09b96; font-size: 9px; line-height: 1.6; }
.gems-back-link { display: inline-flex; align-items: center; gap: 7px; margin: 22px 0; color: #777780; font-size: 10px; font-weight: 800; }
.gem-detail-page { padding-bottom: 70px; }
.gem-detail-hero { display: grid; grid-template-columns: .85fr 1.15fr; gap: 36px; align-items: center; padding: 28px; border: 1px solid #eee9e4; border-radius: 20px; background: white; }
.gem-detail-visual { height: 330px; overflow: hidden; border-radius: 15px; background: #fff0e7; }
.gem-detail-visual img { width: 100%; height: 100%; object-fit: cover; }
.gem-image-placeholder-large { height: 100%; }
.gem-store-illustration { display: grid; width: 190px; height: 190px; place-content: center; justify-items: center; gap: 10px; border-radius: 48% 52% 40% 60%; color: white; background: linear-gradient(140deg, #ffad82, #e95621); text-align: center; }
.gem-store-illustration span { font-size: 8px; font-weight: 900; letter-spacing: .15em; }
.gem-store-illustration strong { font: 850 20px/1.2 'Manrope', sans-serif; }
.gem-detail-copy h1 { margin: 8px 0 10px; color: #2d2d32; font: 850 clamp(28px, 4vw, 43px)/1.1 'Manrope', sans-serif; letter-spacing: -1.5px; }
.gem-detail-copy > p:not(.gem-detail-disclaimer) { color: #85858d; font-size: 12px; line-height: 1.75; }
.gem-detail-meta { display: grid; gap: 9px; margin: 18px 0; }
.gem-detail-meta span { display: flex; align-items: flex-start; gap: 7px; color: #777780; font-size: 10px; line-height: 1.5; }
.gem-detail-meta svg { flex: 0 0 auto; color: #e36a3b; }
.gem-detail-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; }
.gem-detail-actions .button { min-height: 39px; padding-inline: 12px; font-size: 9px; }
.gem-detail-disclaimer { display: flex; gap: 6px; margin-top: 16px; color: #9b938d; font-size: 9px; line-height: 1.5; }
.gem-detail-disclaimer svg { flex: 0 0 auto; color: #319661; }
.gem-detail-lower { display: grid; grid-template-columns: .9fr 1.1fr; gap: 18px; }
.gem-detail-info-card { margin-top: 18px; }
.gem-detail-info-card h2 { margin: 0 0 10px; color: #37373d; font: 800 21px 'Manrope', sans-serif; }
.gem-detail-info-card > p { color: #85858d; font-size: 11px; line-height: 1.8; }
.gem-detail-info-card h3 { margin: 22px 0 10px; color: #4a4a51; font: 800 12px 'Manrope', sans-serif; }
.gem-dish-list { display: flex; flex-wrap: wrap; gap: 6px; }
.gem-campus-label { margin-top: 20px; padding-top: 13px; border-top: 1px solid #f0ece8; color: #a19c97; font-size: 9px; }
.gem-comments-card { margin-top: 18px; }
.gem-comments-card .section-heading { margin-bottom: 17px; }
.gem-comment-count { display: inline-flex; align-items: center; gap: 5px; color: #85858d; font-size: 9px; }
.gem-comment-form { display: grid; justify-items: end; gap: 8px; }
.gem-comments-list { display: grid; gap: 15px; margin-top: 20px; }
.gem-comment { display: flex; align-items: flex-start; gap: 10px; padding-top: 14px; border-top: 1px solid #f1eeeb; }
.gem-comment-avatar { display: grid; width: 30px; height: 30px; flex: 0 0 auto; place-items: center; border-radius: 10px; color: #ca5b30; background: #fff0e7; font-size: 11px; font-weight: 900; }
.gem-comment > div:last-child { display: grid; min-width: 0; grid-template-columns: 1fr auto; gap: 4px 10px; }
.gem-comment strong { color: #4c4c52; font-size: 9px; }
.gem-comment time { color: #a4a4aa; font-size: 8px; }
.gem-comment p { grid-column: 1 / -1; margin: 0; color: #777780; font-size: 10px; line-height: 1.6; overflow-wrap: anywhere; }
.gem-no-comments { color: #999; font-size: 10px; }
.gems-detail-loading { min-height: 300px; display: grid; place-content: center; gap: 15px; color: #888; }
.gems-admin-page { padding-block: 40px 75px; }
.gems-admin-hero { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 32px; border: 1px solid #eee4dc; border-radius: 18px; background: #fff8f2; }
.gems-admin-hero .eyebrow { display: flex; align-items: center; gap: 6px; }
.gems-admin-hero h1 { font-size: clamp(26px, 3.5vw, 38px); }
.gems-admin-hero p { margin-bottom: 0; }
.gems-admin-toolbar { display: flex; align-items: center; gap: 12px; margin: 22px 0; }
.gems-admin-count { display: flex; align-items: center; gap: 8px; margin-right: auto; color: #777; font-size: 10px; }
.gems-admin-count svg { color: #e76a38; }
.gems-admin-count strong { color: #34343a; font-size: 18px; }
.gems-admin-toolbar label { display: flex; align-items: center; gap: 6px; color: #888; }
.gems-admin-toolbar select { height: 36px; padding: 0 9px; border: 1px solid #eae5df; border-radius: 8px; color: #555; background: white; font-size: 9px; }
.gems-admin-list { display: grid; gap: 14px; }
.gems-admin-card { display: grid; gap: 15px; padding: 19px; border: 1px solid #eee9e4; border-radius: 15px; background: white; }
.gems-admin-card-main { display: grid; grid-template-columns: 1fr 235px; gap: 18px; }
.gems-admin-card h2 { margin: 9px 0 6px; color: #38383e; font: 800 17px 'Manrope', sans-serif; }
.gems-admin-card p { margin: 0 0 10px; color: #85858d; font-size: 10px; line-height: 1.6; }
.gems-private-contact { display: grid; align-content: center; gap: 7px; padding: 13px; border: 1px solid #f1e8de; border-radius: 10px; background: #fffcf8; }
.gems-private-contact small { color: #b0784e; font-size: 7px; font-weight: 900; letter-spacing: .1em; }
.gems-private-contact strong { color: #4d4b48; font-size: 13px; }
.gems-private-contact span { color: #92908c; font-size: 8px; overflow-wrap: anywhere; }
.gems-admin-signals { display: flex; flex-wrap: wrap; gap: 8px 16px; padding: 11px 0; border-top: 1px solid #f1eeeb; border-bottom: 1px solid #f1eeeb; color: #7f7f86; font-size: 8px; }
.gems-admin-controls { display: grid; grid-template-columns: .8fr 1.5fr auto; gap: 12px; align-items: end; }
.gems-admin-controls .field-label input, .gems-admin-controls .field-label select { width: 100%; min-height: 38px; padding: 0 10px; border: 1px solid #e9e5e1; border-radius: 8px; color: #4b4b51; background: white; font-size: 9px; }
.gems-admin-privacy { margin-bottom: 0; }
@media (max-width: 900px) { .gems-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .gems-hero { padding: 34px; } .gem-detail-hero { gap: 22px; } }
@media (max-width: 680px) {
  .gems-page { padding-block: 20px 55px; }
  .gems-hero { grid-template-columns: 1fr; padding: 27px 23px; }
  .gems-hero-art { min-height: 215px; }
  .gems-art-main { width: 165px; height: 165px; }
  .gems-art-pin { left: 0; }
  .gems-art-sticker { right: 0; width: 90px; height: 90px; font-size: 10px; }
  .gems-list-section { margin-top: 38px; }
  .gems-list-section .section-heading { align-items: stretch; flex-direction: column; }
  .gems-search { min-width: 0; }
  .gems-grid { grid-template-columns: 1fr; }
  .gems-form-panel, .gem-detail-info-card, .gem-comments-card { padding: 18px; }
  .gems-form-panel .section-heading { align-items: flex-start; }
  .gems-form-panel .form-two-col { grid-template-columns: 1fr; }
  .gem-detail-hero { grid-template-columns: 1fr; padding: 16px; }
  .gem-detail-visual { height: 220px; }
  .gem-detail-lower { grid-template-columns: 1fr; gap: 0; }
  .gems-admin-hero { align-items: flex-start; flex-direction: column; padding: 22px; }
  .gems-admin-toolbar { flex-wrap: wrap; }
  .gems-admin-card-main { grid-template-columns: 1fr; }
  .gems-admin-controls { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) { .gem-card, .gem-card-image img { transition: none; } }
.gems-admin-tabs { display: flex; flex-wrap: wrap; gap: 7px; margin: 22px 0 6px; padding-bottom: 12px; border-bottom: 1px solid #eee9e4; }
.gems-admin-tabs button { display: inline-flex; align-items: center; gap: 7px; min-height: 37px; padding: 0 12px; border: 1px solid transparent; border-radius: 8px; color: #777780; background: transparent; font-size: 9px; font-weight: 850; cursor: pointer; }
.gems-admin-tabs button.active { border-color: #f4d8c9; color: #cf5423; background: #fff5ef; }
.gems-hidden-toggle { display: inline-flex; align-items: center; gap: 7px; color: #777780; font-size: 9px; }
.gems-admin-comments { display: grid; gap: 10px; }
.gems-admin-comment { display: flex; align-items: flex-start; justify-content: space-between; gap: 15px; padding: 16px; border: 1px solid #eee9e4; border-radius: 12px; background: white; }
.gems-admin-comment > div { display: grid; gap: 5px; min-width: 0; }
.gems-admin-comment strong { color: #49494f; font-size: 10px; }
.gems-admin-comment span, .gems-admin-comment time { color: #9a9aa0; font-size: 8px; }
.gems-admin-comment p { margin: 3px 0; color: #717179; font-size: 10px; line-height: 1.6; }
@media (max-width: 680px) { .gems-admin-comment { flex-direction: column; } }
```

## 3. Register the administrator account

There is intentionally no public administrator registration. First create a normal CampusLoop account, then promote a trusted account directly in MongoDB after verifying the email address. In MongoDB Compass, open the `users` collection and update the correct account's `role` field to `admin`, or run:

```javascript
db.users.updateOne(
  { email: "admin@example.com" },
  { $set: { role: "admin" } }
)
```

Replace the email with the trusted account's actual email. Never expose this database operation through a public API. Sign out and sign back in (or reload to refresh the account profile) before opening `/admin/local-gems`.

## 4. Run the same project

From the repository root:

```bash
npm install
cd backend
npm install
cd ..
docker compose up -d mongo
```

Terminal 1 — backend:

```bash
npm run dev:api
```

Terminal 2 — frontend:

```bash
npm run dev
```

Open `http://localhost:5173/gems`.

## 5. Test the student journey

1. Register/sign in with a student account.
2. Open `/gems` and submit a restaurant suggestion.
3. Try submitting the same restaurant name + locality again for the same campus; the duplicate check should reject it.
4. Open a suggestion detail page.
5. Toggle **I support this** and **I would order**. Each student can have one active signal of each type for a suggestion.
6. Add a comment.
7. Open a different browser session/account and verify that the public listing shows counts and comments but never the private contact number.

## 6. Test administrator moderation

1. Promote a trusted account to `admin` in MongoDB as described above.
2. Sign out and sign in as that administrator.
3. Open `/admin/local-gems`.
4. Change a suggestion status and add an internal review note.
5. Open **Comment moderation** and hide/restore a comment.
6. Export the restaurant-lead CSV. It includes private contact details, so treat it as confidential.

## 7. API endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/gems` | Public |
| POST | `/api/gems` | Student |
| GET | `/api/gems/:id` | Public |
| GET | `/api/gems/:id/comments` | Public |
| POST | `/api/gems/:id/comments` | Student |
| DELETE | `/api/gems/:id/comments/:commentId` | Comment owner or admin |
| GET | `/api/gems/:id/my-votes` | Student |
| POST | `/api/gems/:id/vote` | Student |
| GET | `/api/gems/admin/suggestions` | Admin |
| PATCH | `/api/gems/admin/suggestions/:id/status` | Admin |
| GET | `/api/gems/admin/comments?hidden=false` | Admin |
| PATCH | `/api/gems/admin/comments/:commentId` | Admin |
| GET | `/api/gems/admin/export.csv` | Admin |

## 8. Data integrity and privacy

- Public response objects are assembled from an explicit allow-list.
- `contactPhonePrivate`, `submittedBy` and `reviewNote` are excluded from normal model queries; private contact is selected only by admin endpoints.
- Students cannot choose their own college/campus or submitter identity in the API; those values come from the authenticated account.
- Duplicate detection is campus-scoped and uses normalized restaurant name + locality, backed by a unique MongoDB index.
- Restaurant suggestions have moderation statuses and are not represented as confirmed partnerships.
- Support and would-order counts are CampusLoop interaction signals, not actual purchases or Swiggy order counts.
- The lead CSV contains private restaurant contact information and must be stored/shared only with authorised reviewers.
- Basic rate limits apply to submissions and student interaction endpoints.

## 9. Verification status

Source syntax transpilation and CSS brace checks were run for this module. A full dependency-backed frontend build, backend semantic typecheck, MongoDB runtime test and browser end-to-end test have not been completed in this environment. Run the local test/build commands after installing dependencies and report any terminal error before moving to Module 7.
