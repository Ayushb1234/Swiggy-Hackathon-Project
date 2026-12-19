import { Router } from 'express';
import { Dish } from '../models/Dish.js';
import { Restaurant } from '../models/Restaurant.js';

const router = Router();
const allowedMealPeriods = new Set(['breakfast', 'lunch', 'snacks', 'dinner']);

function queryText(value: unknown, maxLength = 80) {
  return String(value ?? '').trim().slice(0, maxLength);
}

function queryNumber(value: unknown) {
  if (value === undefined || value === null || value === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

router.get('/dishes', async (req, res, next) => {
  try {
    const q = queryText(req.query.q, 80);
    const cuisine = queryText(req.query.cuisine, 40).toLowerCase();
    const mealPeriod = queryText(req.query.mealPeriod, 20).toLowerCase();
    const maxPrice = queryNumber(req.query.maxPrice);
    const vegetarian = queryText(req.query.vegetarian, 5);
    const sort = queryText(req.query.sort, 20);

    const filter: Record<string, any> = {};
    if (q) filter.$or = [
      { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { description: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { category: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    ];
    if (cuisine) filter.cuisines = cuisine;
    if (mealPeriod && allowedMealPeriods.has(mealPeriod)) filter.mealPeriods = mealPeriod;
    if (maxPrice !== undefined) filter.price = { $lte: maxPrice };
    if (vegetarian === 'true') filter.isVegetarian = true;
    if (vegetarian === 'false') filter.isVegetarian = false;

    let sortBy: Record<string, 1 | -1> = { samplePopularityScore: -1, name: 1 };
    if (sort === 'price-low') sortBy = { price: 1, name: 1 };
    if (sort === 'price-high') sortBy = { price: -1, name: 1 };
    if (sort === 'trending') sortBy = { sampleTrendChange: -1, samplePopularityScore: -1 };

    const dishes = await Dish.find(filter)
      .sort(sortBy)
      .limit(40)
      .populate('restaurant', 'name slug locality isSwiggyListed')
      .lean();

    res.json({ dataMode: 'demo', source: 'seeded-demo-catalog', count: dishes.length, dishes });
  } catch (error) {
    next(error);
  }
});

router.get('/restaurants', async (req, res, next) => {
  try {
    const q = queryText(req.query.q, 80);
    const cuisine = queryText(req.query.cuisine, 40).toLowerCase();
    const maxPrice = queryNumber(req.query.maxPrice);
    const sort = queryText(req.query.sort, 20);
    const filter: Record<string, any> = {};

    if (q) filter.$or = [
      { name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { description: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { locality: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    ];
    if (cuisine) filter.cuisines = cuisine;
    if (maxPrice !== undefined) filter.priceForTwo = { $lte: maxPrice };

    let sortBy: Record<string, 1 | -1> = { samplePopularityScore: -1, name: 1 };
    if (sort === 'budget') sortBy = { priceForTwo: 1, name: 1 };
    if (sort === 'new') sortBy = { createdAt: -1 };

    const restaurants = await Restaurant.find(filter).sort(sortBy).limit(40).lean();
    res.json({ dataMode: 'demo', source: 'seeded-demo-catalog', count: restaurants.length, restaurants });
  } catch (error) {
    next(error);
  }
});

router.get('/restaurants/:slug', async (req, res, next) => {
  try {
    const slug = queryText(req.params.slug, 100);
    const restaurant = await Restaurant.findOne({ slug }).lean();
    if (!restaurant) {
      res.status(404).json({ message: 'Restaurant not found in the CampusLoop demo catalog.' });
      return;
    }

    const dishes = await Dish.find({ restaurant: restaurant._id }).sort({ samplePopularityScore: -1 }).lean();
    res.json({ dataMode: 'demo', source: 'seeded-demo-catalog', restaurant, dishes });
  } catch (error) {
    next(error);
  }
});

export default router;
