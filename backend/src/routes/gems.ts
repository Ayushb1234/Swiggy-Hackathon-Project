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
