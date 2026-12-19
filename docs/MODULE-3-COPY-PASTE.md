# CampusLoop — Module 3: Food Discovery (Copy/Paste Guide)

Use this guide inside your **existing CampusLoop repository**. Do not make a new repository or a nested project folder.

## What Module 3 adds

- Trending dish page with search, meal-period, cuisine, vegetarian, budget and sort filters.
- Restaurant directory with search, cuisine, budget and sorting.
- Restaurant detail page with menu ideas and listing information.
- Express + MongoDB discovery API and a seed script containing 10 demo restaurants and 13 demo dishes.
- Explicit demo-mode labels. Seed scores, trend percentages, prices, listing flags and opening notes are illustrative and are not live or verified campus data.

## Files to create or replace

Create the folders if they do not already exist. For every item below, create or replace the file at the exact path shown.

## CREATE: `backend/src/models/Restaurant.ts`

```typescript
import { Schema, model, models } from 'mongoose';

const restaurantSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, maxlength: 500 },
    locality: { type: String, required: true, maxlength: 120 },
    address: { type: String, required: true, maxlength: 250 },
    cuisines: { type: [String], default: [] },
    priceForTwo: { type: Number, required: true, min: 0 },
    priceBand: { type: String, required: true },
    coverImage: { type: String, required: true },
    isSwiggyListed: { type: Boolean, default: false },
    openingNote: { type: String, default: 'Check with the restaurant for current hours.' },
    samplePopularityScore: { type: Number, default: 0, min: 0, max: 100 },
    sampleInteractionCount: { type: Number, default: 0, min: 0 },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

restaurantSchema.index({ name: 'text', description: 'text', locality: 'text', cuisines: 'text' });

export const Restaurant = models.Restaurant || model('Restaurant', restaurantSchema);

```

## CREATE: `backend/src/models/Dish.ts`

```typescript
import { Schema, model, models } from 'mongoose';

const dishSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true },
    description: { type: String, required: true, maxlength: 400 },
    price: { type: Number, required: true, min: 0 },
    isVegetarian: { type: Boolean, default: true },
    cuisines: { type: [String], default: [] },
    mealPeriods: { type: [String], default: [] },
    image: { type: String, required: true },
    restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    samplePopularityScore: { type: Number, default: 0, min: 0, max: 100 },
    sampleTrendChange: { type: Number, default: 0, min: -100, max: 100 },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

dishSchema.index({ name: 'text', description: 'text', category: 'text', cuisines: 'text' });

export const Dish = models.Dish || model('Dish', dishSchema);

```

## CREATE: `backend/src/routes/discovery.ts`

```typescript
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

```

## CREATE: `backend/src/scripts/seedDiscovery.ts`

```typescript
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { Restaurant } from '../models/Restaurant.js';
import { Dish } from '../models/Dish.js';

const restaurants = [
  {
    name: 'Dosa District', slug: 'dosa-district', description: 'South Indian breakfast classics, crisp dosas and comforting tiffin plates.', locality: 'Campus Gate', address: 'Campus Gate Market, Main Road', cuisines: ['south-indian', 'breakfast'], priceForTwo: 180, priceBand: '₹80–₹200', coverImage: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: false, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 94, sampleInteractionCount: 124, isDemo: true,
  },
  {
    name: 'Momo Junction', slug: 'momo-junction', description: 'Steamed dumplings, spicy chutneys and quick evening snacks.', locality: 'North Block', address: 'North Block Food Lane, Shop 8', cuisines: ['street-food', 'snacks'], priceForTwo: 220, priceBand: '₹90–₹250', coverImage: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: true, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 91, sampleInteractionCount: 109, isDemo: true,
  },
  {
    name: 'The Biryani Room', slug: 'the-biryani-room', description: 'Aromatic dum biryani, rice bowls and hearty lunch portions.', locality: 'Market Square', address: 'Market Square, Food Court Level 1', cuisines: ['north-indian', 'biryani'], priceForTwo: 320, priceBand: '₹140–₹360', coverImage: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: true, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 89, sampleInteractionCount: 98, isDemo: true,
  },
  {
    name: 'Roll Republic', slug: 'roll-republic', description: 'Quick rolls, wraps and filling bites between classes.', locality: 'Library Road', address: 'Library Road, Student Plaza', cuisines: ['north-indian', 'snacks'], priceForTwo: 240, priceBand: '₹100–₹260', coverImage: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: false, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 86, sampleInteractionCount: 82, isDemo: true,
  },
  {
    name: 'Wok This Way', slug: 'wok-this-way', description: 'Indo-Chinese noodles, fried rice and wok-tossed comfort food.', locality: 'East Gate', address: 'East Gate Market, Unit 12', cuisines: ['indo-chinese', 'dinner'], priceForTwo: 280, priceBand: '₹120–₹320', coverImage: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: true, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 83, sampleInteractionCount: 77, isDemo: true,
  },
  {
    name: 'Chai & Chaat Corner', slug: 'chai-chaat-corner', description: 'Chaat, chai and small plates for the evening break.', locality: 'Hostel Circle', address: 'Hostel Circle, Kiosk 3', cuisines: ['street-food', 'snacks'], priceForTwo: 150, priceBand: '₹50–₹180', coverImage: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: false, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 79, sampleInteractionCount: 65, isDemo: true,
  },
  {
    name: 'South Spice Cafe', slug: 'south-spice-cafe', description: 'South Indian tiffin, filter coffee and light breakfast plates.', locality: 'Academic Block', address: 'Academic Block Road, Shop 4', cuisines: ['south-indian', 'breakfast'], priceForTwo: 170, priceBand: '₹60–₹190', coverImage: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: false, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 76, sampleInteractionCount: 58, isDemo: true,
  },
  {
    name: 'Campus Pizza Co.', slug: 'campus-pizza-co', description: 'Personal pizzas, garlic bread and easy group-order options.', locality: 'Central Avenue', address: 'Central Avenue, Food Street', cuisines: ['pizza', 'fast-food'], priceForTwo: 350, priceBand: '₹150–₹400', coverImage: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: true, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 74, sampleInteractionCount: 54, isDemo: true,
  },
  {
    name: 'Green Bowl Kitchen', slug: 'green-bowl-kitchen', description: 'Vegetarian bowls, rice plates and lighter lunch options.', locality: 'Library Road', address: 'Library Road, Wellness Corner', cuisines: ['healthy', 'north-indian'], priceForTwo: 260, priceBand: '₹120–₹300', coverImage: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: false, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 72, sampleInteractionCount: 49, isDemo: true,
  },
  {
    name: 'Late Night Express', slug: 'late-night-express', description: 'Late-evening rice bowls, biryani and filling quick meals.', locality: 'Hostel Circle', address: 'Hostel Circle, Night Market Lane', cuisines: ['biryani', 'north-indian'], priceForTwo: 330, priceBand: '₹140–₹380', coverImage: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=1200&q=85', isSwiggyListed: true, openingNote: 'Sample listing — verify opening hours directly.', samplePopularityScore: 70, sampleInteractionCount: 44, isDemo: true,
  },
];

const dishes = [
  { name: 'Masala Dosa', slug: 'masala-dosa', category: 'South Indian', description: 'Crisp dosa filled with spiced potato, served with chutneys.', price: 80, isVegetarian: true, cuisines: ['south-indian'], mealPeriods: ['breakfast'], image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'dosa-district', samplePopularityScore: 98, sampleTrendChange: 14 },
  { name: 'Idli Sambar', slug: 'idli-sambar', category: 'South Indian', description: 'Soft idlis with warm sambar and coconut chutney.', price: 65, isVegetarian: true, cuisines: ['south-indian'], mealPeriods: ['breakfast'], image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'dosa-district', samplePopularityScore: 86, sampleTrendChange: 8 },
  { name: 'Steamed Veg Momos', slug: 'steamed-veg-momos', category: 'Street Food', description: 'Steamed vegetable dumplings with spicy red chutney.', price: 90, isVegetarian: true, cuisines: ['street-food'], mealPeriods: ['snacks', 'dinner'], image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'momo-junction', samplePopularityScore: 96, sampleTrendChange: 19 },
  { name: 'Veg Dum Biryani', slug: 'veg-dum-biryani', category: 'Biryani', description: 'Layered rice, vegetables, herbs and fragrant spices.', price: 140, isVegetarian: true, cuisines: ['north-indian', 'biryani'], mealPeriods: ['lunch', 'dinner'], image: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'the-biryani-room', samplePopularityScore: 93, sampleTrendChange: 12 },
  { name: 'Paneer Kathi Roll', slug: 'paneer-kathi-roll', category: 'Quick Bites', description: 'Paneer tikka, crunchy vegetables and mint chutney in a wrap.', price: 110, isVegetarian: true, cuisines: ['north-indian'], mealPeriods: ['lunch', 'snacks'], image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'roll-republic', samplePopularityScore: 88, sampleTrendChange: 7 },
  { name: 'Veg Hakka Noodles', slug: 'veg-hakka-noodles', category: 'Indo-Chinese', description: 'Wok-tossed noodles with vegetables and savoury sauce.', price: 120, isVegetarian: true, cuisines: ['indo-chinese'], mealPeriods: ['dinner', 'snacks'], image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'wok-this-way', samplePopularityScore: 85, sampleTrendChange: 10 },
  { name: 'Chilli Chicken Momos', slug: 'chilli-chicken-momos', category: 'Street Food', description: 'Chicken dumplings tossed in a spicy chilli sauce.', price: 130, isVegetarian: false, cuisines: ['street-food'], mealPeriods: ['snacks', 'dinner'], image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'momo-junction', samplePopularityScore: 82, sampleTrendChange: 6 },
  { name: 'Aloo Tikki Chaat', slug: 'aloo-tikki-chaat', category: 'Street Food', description: 'Crisp potato patties with yoghurt, chutneys and masala.', price: 70, isVegetarian: true, cuisines: ['street-food'], mealPeriods: ['snacks'], image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'chai-chaat-corner', samplePopularityScore: 80, sampleTrendChange: 11 },
  { name: 'Chole Kulche', slug: 'chole-kulche', category: 'North Indian', description: 'Spiced chickpeas with soft kulcha bread.', price: 95, isVegetarian: true, cuisines: ['north-indian'], mealPeriods: ['breakfast', 'lunch'], image: 'https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'chai-chaat-corner', samplePopularityScore: 78, sampleTrendChange: 4 },
  { name: 'Masala Idli', slug: 'masala-idli', category: 'South Indian', description: 'Bite-sized idlis tossed with spices and curry leaves.', price: 75, isVegetarian: true, cuisines: ['south-indian'], mealPeriods: ['breakfast', 'snacks'], image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'south-spice-cafe', samplePopularityScore: 73, sampleTrendChange: 5 },
  { name: 'Cheese Corn Pizza', slug: 'cheese-corn-pizza', category: 'Pizza', description: 'A cheesy personal pizza topped with sweet corn.', price: 160, isVegetarian: true, cuisines: ['pizza', 'fast-food'], mealPeriods: ['lunch', 'dinner'], image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'campus-pizza-co', samplePopularityScore: 75, sampleTrendChange: 9 },
  { name: 'Paneer Power Bowl', slug: 'paneer-power-bowl', category: 'Healthy Bowls', description: 'Paneer, grains and vegetables in a filling bowl.', price: 155, isVegetarian: true, cuisines: ['healthy', 'north-indian'], mealPeriods: ['lunch'], image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'green-bowl-kitchen', samplePopularityScore: 71, sampleTrendChange: 7 },
  { name: 'Chicken Biryani', slug: 'chicken-biryani', category: 'Biryani', description: 'Aromatic rice layered with chicken and fragrant spices.', price: 175, isVegetarian: false, cuisines: ['biryani', 'north-indian'], mealPeriods: ['lunch', 'dinner'], image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=900&q=85', restaurantSlug: 'late-night-express', samplePopularityScore: 84, sampleTrendChange: 13 },
];

async function seed() {
  await connectDatabase();
  const restaurantIds = new Map<string, string>();

  for (const restaurant of restaurants) {
    const saved = await Restaurant.findOneAndUpdate(
      { slug: restaurant.slug },
      { $set: restaurant },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    restaurantIds.set(restaurant.slug, String(saved._id));
  }

  for (const dish of dishes) {
    const { restaurantSlug, ...dishData } = dish;
    const restaurantId = restaurantIds.get(restaurantSlug);
    if (!restaurantId) throw new Error(`Missing seeded restaurant: ${restaurantSlug}`);
    await Dish.findOneAndUpdate(
      { slug: dish.slug },
      { $set: { ...dishData, restaurant: new mongoose.Types.ObjectId(restaurantId), isDemo: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  console.log(`Seeded ${restaurants.length} demo restaurants and ${dishes.length} demo dishes.`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Discovery seed failed:', error);
  await mongoose.disconnect();
  process.exitCode = 1;
});

```

## CREATE: `src/lib/discoveryApi.ts`

```typescript
import { apiRequest } from './api';

export type DiscoveryRestaurantSummary = {
  name: string;
  slug: string;
  locality: string;
  isSwiggyListed: boolean;
};

export type DiscoveryDish = {
  _id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  price: number;
  isVegetarian: boolean;
  cuisines: string[];
  mealPeriods: string[];
  image: string;
  samplePopularityScore: number;
  sampleTrendChange: number;
  isDemo: boolean;
  restaurant: DiscoveryRestaurantSummary;
};

export type DiscoveryRestaurant = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  locality: string;
  address: string;
  cuisines: string[];
  priceForTwo: number;
  priceBand: string;
  coverImage: string;
  isSwiggyListed: boolean;
  openingNote: string;
  samplePopularityScore: number;
  sampleInteractionCount: number;
  isDemo: boolean;
};

export type DiscoveryFilters = {
  q?: string;
  cuisine?: string;
  mealPeriod?: string;
  maxPrice?: number | '';
  vegetarian?: boolean;
  sort?: string;
};

function buildQuery(filters: DiscoveryFilters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === '' || value === false) return;
    if (key === 'vegetarian' && value === true) params.set(key, 'true');
    else params.set(key, String(value));
  });
  return params.toString();
}

export async function fetchDishes(filters: DiscoveryFilters = {}) {
  const query = buildQuery(filters);
  return apiRequest<{ dataMode: 'demo'; source: string; count: number; dishes: DiscoveryDish[] }>(`/discovery/dishes${query ? `?${query}` : ''}`);
}

export async function fetchRestaurants(filters: DiscoveryFilters = {}) {
  const query = buildQuery(filters);
  return apiRequest<{ dataMode: 'demo'; source: string; count: number; restaurants: DiscoveryRestaurant[] }>(`/discovery/restaurants${query ? `?${query}` : ''}`);
}

export async function fetchRestaurant(slug: string) {
  return apiRequest<{ dataMode: 'demo'; source: string; restaurant: DiscoveryRestaurant; dishes: Array<Omit<DiscoveryDish, 'restaurant'> & { restaurant?: DiscoveryRestaurantSummary }> }>(`/discovery/restaurants/${encodeURIComponent(slug)}`);
}

```

## CREATE: `src/components/discovery/DiscoveryDishCard.tsx`

```tsx
import { ArrowUpRight, Leaf, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DiscoveryDish } from '../../lib/discoveryApi';

export function DiscoveryDishCard({ dish, rank }: { dish: DiscoveryDish; rank: number }) {
  return (
    <article className="discovery-dish-card">
      <Link to={`/restaurants/${dish.restaurant.slug}`} className="discovery-dish-image-link" aria-label={`Explore ${dish.name} at ${dish.restaurant.name}`}>
        <img src={dish.image} alt={dish.name} loading="lazy" />
        <span className="discovery-rank">#{rank}</span>
        <span className="discovery-image-arrow"><ArrowUpRight size={17} /></span>
      </Link>
      <div className="discovery-dish-content">
        <div className="discovery-card-kicker"><span>{dish.category}</span>{dish.isVegetarian && <span className="veg-indicator" title="Vegetarian"><Leaf size={13} /></span>}</div>
        <h3><Link to={`/restaurants/${dish.restaurant.slug}`}>{dish.name}</Link></h3>
        <p>{dish.description}</p>
        <div className="discovery-dish-meta"><strong>₹{dish.price}</strong><span><TrendingUp size={13} /> +{dish.sampleTrendChange}% sample trend</span></div>
        <Link className="discovery-restaurant-link" to={`/restaurants/${dish.restaurant.slug}`}>{dish.restaurant.name} <ArrowUpRight size={13} /></Link>
      </div>
    </article>
  );
}

```

## CREATE: `src/components/discovery/RestaurantCard.tsx`

```tsx
import { ArrowUpRight, MapPin, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DiscoveryRestaurant } from '../../lib/discoveryApi';

export function RestaurantCard({ restaurant, rank }: { restaurant: DiscoveryRestaurant; rank: number }) {
  return (
    <article className="discovery-restaurant-card">
      <Link to={`/restaurants/${restaurant.slug}`} className="restaurant-cover-link" aria-label={`View ${restaurant.name}`}>
        <img src={restaurant.coverImage} alt={`${restaurant.name} food and restaurant`} loading="lazy" />
        <span className="discovery-rank">#{rank}</span>
        <span className="restaurant-cover-arrow"><ArrowUpRight size={17} /></span>
      </Link>
      <div className="restaurant-card-body">
        <div className="restaurant-card-title"><div><h3><Link to={`/restaurants/${restaurant.slug}`}>{restaurant.name}</Link></h3><span><MapPin size={12} /> {restaurant.locality}</span></div><span className="restaurant-score">{restaurant.samplePopularityScore}<small>demo score</small></span></div>
        <p>{restaurant.description}</p>
        <div className="restaurant-cuisines">{restaurant.cuisines.slice(0, 3).map((cuisine) => <span key={cuisine}>{cuisine.replaceAll('-', ' ')}</span>)}</div>
        <div className="restaurant-card-bottom"><span><Store size={13} /> {restaurant.priceBand}</span><Link to={`/restaurants/${restaurant.slug}`}>Explore <ArrowUpRight size={14} /></Link></div>
      </div>
    </article>
  );
}

```

## CREATE: `src/pages/TrendingPage.tsx`

```tsx
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Filter, Leaf, Search, TrendingUp, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '../components/SectionHeading';
import { DiscoveryDishCard } from '../components/discovery/DiscoveryDishCard';
import { fetchDishes, type DiscoveryDish } from '../lib/discoveryApi';

const mealTabs = [
  { id: '', label: 'All day', emoji: '🍽️' },
  { id: 'breakfast', label: 'Breakfast', emoji: '☀️' },
  { id: 'lunch', label: 'Lunch', emoji: '🍱' },
  { id: 'snacks', label: 'Evening snacks', emoji: '🌤️' },
  { id: 'dinner', label: 'Dinner', emoji: '🌙' },
];

export function TrendingPage() {
  const [dishes, setDishes] = useState<DiscoveryDish[]>([]);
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
          {mealTabs.map((tab) => <button key={tab.id || 'all'} type="button" className={mealPeriod === tab.id ? 'active' : ''} onClick={() => setMealPeriod(tab.id)}><span>{tab.emoji}</span>{tab.label}</button>)}
        </div>
        <div className="discovery-filter-panel">
          <label className="discovery-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dosa, momos, biryani..." aria-label="Search dishes" /></label>
          <label className="filter-select"><span>Cuisine</span><select value={cuisine} onChange={(event) => setCuisine(event.target.value)}><option value="">All cuisines</option><option value="south-indian">South Indian</option><option value="north-indian">North Indian</option><option value="street-food">Street food</option><option value="indo-chinese">Indo-Chinese</option><option value="biryani">Biryani</option></select></label>
          <label className="filter-select"><span>Budget</span><select value={maxPrice} onChange={(event) => setMaxPrice(event.target.value ? Number(event.target.value) : '')}><option value="">Any price</option><option value="100">Under ₹100</option><option value="150">Under ₹150</option><option value="200">Under ₹200</option></select></label>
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

## CREATE: `src/pages/RestaurantsPage.tsx`

```tsx
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '../components/SectionHeading';
import { RestaurantCard } from '../components/discovery/RestaurantCard';
import { fetchRestaurants, type DiscoveryRestaurant } from '../lib/discoveryApi';

export function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState<DiscoveryRestaurant[]>([]);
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
          <label className="filter-select"><span>Cuisine</span><select value={cuisine} onChange={(event) => setCuisine(event.target.value)}><option value="">All cuisines</option><option value="south-indian">South Indian</option><option value="north-indian">North Indian</option><option value="street-food">Street food</option><option value="indo-chinese">Indo-Chinese</option><option value="biryani">Biryani</option></select></label>
          <label className="filter-select"><span>Budget for two</span><select value={maxPrice} onChange={(event) => setMaxPrice(event.target.value ? Number(event.target.value) : '')}><option value="">Any budget</option><option value="200">Up to ₹200</option><option value="250">Up to ₹250</option><option value="300">Up to ₹300</option></select></label>
          <label className="filter-select"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="popular">Popularity</option><option value="budget">Budget first</option><option value="new">Recently added</option></select></label>
        </div>
        {loading ? <div className="discovery-loading"><span /><span /><span /></div> : error ? <div className="discovery-empty"><strong>Unable to load restaurants.</strong><p>{error}</p></div> : restaurants.length ? <><div className="discovery-results-line"><span>{restaurants.length} places found</span><span>Sample campus directory</span></div><div className="restaurant-grid">{restaurants.map((restaurant, index) => <RestaurantCard key={restaurant._id} restaurant={restaurant} rank={index + 1} />)}</div></> : <div className="discovery-empty"><strong>No restaurants match these filters.</strong><p>Try a wider budget or another cuisine.</p><button className="button button-outline" onClick={() => { setQuery(''); setCuisine(''); setMaxPrice(''); setSort('popular'); }}>Clear filters</button></div>}
      </section>
    </section>
  );
}

```

## CREATE: `src/pages/RestaurantDetailPage.tsx`

```tsx
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Clock3, MapPin, Store } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DiscoveryDishCard } from '../components/discovery/DiscoveryDishCard';
import { fetchRestaurant, type DiscoveryDish, type DiscoveryRestaurant } from '../lib/discoveryApi';

export function RestaurantDetailPage() {
  const { slug = '' } = useParams();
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
      const restaurantSummary = { name: result.restaurant.name, slug: result.restaurant.slug, locality: result.restaurant.locality, isSwiggyListed: result.restaurant.isSwiggyListed };
      setDishes(result.dishes.map((dish) => ({ ...dish, restaurant: dish.restaurant ?? restaurantSummary })) as Array<DiscoveryDish & { restaurant: DiscoveryDish['restaurant'] }>);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'Unable to load this restaurant.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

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

## REPLACE: `backend/src/app.ts`

```typescript
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import discoveryRoutes from './routes/discovery.js';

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

app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error?.code === 11000) {
    res.status(409).json({ message: 'An account with this email already exists.' }); return;
  }
  console.error(error);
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
          <Route path="integrations/swiggy" element={<ComingSoonPage moduleName="Module 4 — Swiggy Integration" />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

```

## REPLACE: `package.json`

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
    "tailwind-merge": "^2.6.0"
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

## REPLACE: `backend/package.json`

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
    "seed:discovery": "tsx src/scripts/seedDiscovery.ts"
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
    "@types/express": "^5.0.0",
    "@types/jsonwebtoken": "^9.0.7",
    "@types/node": "^22.10.2",
    "tsx": "^4.19.2",
    "typescript": "^5.7.3"
  }
}

```

## APPEND: `src/styles/globals.css`

Open the existing stylesheet and paste this entire block at the very bottom. Do not delete the Module 1 or Module 2 styles.

```css
/* MODULE 3 — FOOD DISCOVERY */
.discovery-page { padding-block: 42px 90px; }
.discovery-page-hero { display: grid; grid-template-columns: 1.1fr .9fr; align-items: center; gap: 42px; padding: 24px 0 34px; }
.discovery-page-hero h1, .restaurants-page-heading h1 { max-width: 680px; margin: 14px 0 12px; color: #222326; font: 800 clamp(35px, 4.4vw, 53px)/1.08 'Manrope', sans-serif; letter-spacing: -2.7px; }
.discovery-page-hero h1 em, .restaurants-page-heading h1 em { color: var(--orange); font-style: normal; }
.discovery-page-hero p, .restaurants-page-heading p { max-width: 590px; margin: 0; color: #777983; font-size: 13px; line-height: 1.8; }
.discovery-page-links { display: flex; align-items: center; flex-wrap: wrap; gap: 18px; margin-top: 23px; }
.discovery-page-links > span { display: inline-flex; align-items: center; gap: 7px; color: #92939a; font-size: 9px; font-weight: 850; letter-spacing: .08em; }
.demo-dot { width: 7px; height: 7px; border-radius: 50%; background: #d98b25; box-shadow: 0 0 0 4px #fff0d9; }
.discovery-hero-art { position: relative; min-height: 285px; overflow: hidden; border-radius: 22px; background: #f1e7df; box-shadow: 0 16px 40px rgba(61, 44, 28, .09); }
.discovery-hero-art > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.discovery-hero-art::after { position: absolute; inset: 35% 0 0; background: linear-gradient(transparent, rgba(25, 19, 15, .57)); content: ''; }
.discovery-hero-art > div { position: absolute; z-index: 1; right: 15px; bottom: 15px; left: 15px; display: flex; align-items: center; gap: 11px; padding: 13px; border: 1px solid rgba(255,255,255,.24); border-radius: 14px; color: white; background: rgba(35, 28, 23, .47); backdrop-filter: blur(10px); }
.discovery-hero-art > div > svg { display: grid; width: 35px; height: 35px; padding: 9px; border-radius: 10px; color: white; background: var(--orange); }
.discovery-hero-art > div span { display: grid; gap: 3px; }
.discovery-hero-art > div strong { font: 800 12px 'Manrope', sans-serif; }
.discovery-hero-art > div small { color: rgba(255,255,255,.75); font-size: 9px; }
.discovery-notice { display: flex; align-items: flex-start; gap: 12px; margin: 13px 0 38px; padding: 15px 17px; border: 1px solid #f3dfce; border-radius: 13px; background: #fff8f1; }
.discovery-notice > span { display: grid; width: 31px; height: 31px; flex: 0 0 auto; place-items: center; border-radius: 9px; color: #bd511f; background: #ffeadc; }
.discovery-notice p { margin: 0; color: #77716c; font-size: 10px; line-height: 1.7; }
.discovery-notice strong { color: #4d423b; }
.discovery-section { margin-top: 24px; }
.discovery-section .section-heading { margin-bottom: 19px; }
.meal-tabs { display: flex; gap: 8px; overflow-x: auto; padding: 2px 1px 12px; scrollbar-width: thin; }
.meal-tabs button { display: inline-flex; min-height: 43px; flex: 0 0 auto; align-items: center; gap: 8px; padding: 0 15px; border: 1px solid #eee8e2; border-radius: 999px; color: #696b73; background: white; font-size: 10px; font-weight: 750; transition: .18s ease; }
.meal-tabs button:hover, .meal-tabs button.active { color: #c84b1b; border-color: #ffc8ad; background: #fff2e9; }
.meal-tabs button span { font-size: 15px; }
.discovery-filter-panel, .restaurant-filter-row { display: flex; align-items: end; flex-wrap: wrap; gap: 10px; margin: 12px 0 22px; padding: 14px; border: 1px solid #eee9e5; border-radius: 15px; background: white; }
.discovery-search { display: flex; min-width: 230px; min-height: 43px; flex: 1 1 250px; align-items: center; gap: 9px; padding: 0 12px; border: 1px solid #eee9e5; border-radius: 10px; color: #999; background: #fff; }
.discovery-search input { width: 100%; min-width: 0; border: 0; outline: 0; color: #333; background: transparent; font-size: 10px; }
.discovery-search input::placeholder { color: #a6a6ab; }
.filter-select { display: grid; min-width: 125px; gap: 5px; }
.filter-select > span { color: #9b9ca3; font-size: 8px; font-weight: 850; letter-spacing: .07em; text-transform: uppercase; }
.filter-select select { min-height: 43px; min-width: 125px; padding: 0 27px 0 11px; border: 1px solid #eee9e5; border-radius: 10px; color: #555760; background: white; font-size: 10px; }
.veg-filter, .reset-filter { display: inline-flex; min-height: 43px; align-items: center; justify-content: center; gap: 7px; padding: 0 12px; border: 1px solid #e8e8e8; border-radius: 10px; color: #777982; background: #fff; font-size: 9px; font-weight: 800; }
.veg-filter.active { color: #19784a; border-color: #bfe8d1; background: #edfaf2; }
.reset-filter:hover { color: var(--orange); border-color: #ffd5c2; }
.discovery-results-line { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 2px 13px; color: #9798a0; font-size: 9px; }
.discovery-results-line span:first-child { color: #5c5d65; font-weight: 800; }
.discovery-dish-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 15px; }
.discovery-dish-card, .discovery-restaurant-card { min-width: 0; overflow: hidden; border: 1px solid #eee9e5; border-radius: 16px; background: white; transition: transform .2s ease, box-shadow .2s ease; }
.discovery-dish-card:hover, .discovery-restaurant-card:hover { transform: translateY(-4px); box-shadow: 0 13px 30px rgba(48, 35, 24, .08); }
.discovery-dish-image-link, .restaurant-cover-link { position: relative; display: block; height: 158px; overflow: hidden; background: #f3eee9; }
.discovery-dish-image-link img, .restaurant-cover-link img { width: 100%; height: 100%; object-fit: cover; transition: transform .3s ease; }
.discovery-dish-card:hover .discovery-dish-image-link img, .discovery-restaurant-card:hover .restaurant-cover-link img { transform: scale(1.045); }
.discovery-rank { position: absolute; top: 10px; left: 10px; display: grid; min-width: 31px; height: 29px; place-items: center; padding-inline: 7px; border: 1px solid rgba(255,255,255,.45); border-radius: 9px; color: white; background: rgba(32, 30, 27, .62); backdrop-filter: blur(7px); font: 800 10px 'Manrope', sans-serif; }
.discovery-image-arrow, .restaurant-cover-arrow { position: absolute; right: 10px; bottom: 10px; display: grid; width: 30px; height: 30px; place-items: center; border-radius: 50%; color: #333; background: rgba(255,255,255,.94); }
.discovery-dish-content { padding: 13px; }
.discovery-card-kicker { display: flex; align-items: center; justify-content: space-between; color: #a0a0a5; font-size: 8px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
.discovery-dish-content h3 { margin: 7px 0 5px; color: #303137; font: 800 13px 'Manrope', sans-serif; letter-spacing: -.2px; }
.discovery-dish-content h3 a:hover, .restaurant-card-title h3 a:hover { color: var(--orange); }
.discovery-dish-content > p { min-height: 34px; margin: 0; color: #85868d; font-size: 9px; line-height: 1.6; }
.discovery-dish-meta { display: flex; align-items: center; justify-content: space-between; gap: 7px; margin-top: 12px; }
.discovery-dish-meta > strong { color: #303137; font: 800 16px 'Manrope', sans-serif; }
.discovery-dish-meta > span { display: inline-flex; align-items: center; gap: 4px; color: #279160; font-size: 8px; font-weight: 800; }
.discovery-restaurant-link { display: inline-flex; align-items: center; gap: 4px; margin-top: 10px; padding-top: 9px; border-top: 1px solid #f1eeeb; color: #777982; font-size: 8px; font-weight: 800; }
.discovery-restaurant-link:hover { color: var(--orange); }
.discovery-loading { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.discovery-loading span { height: 260px; border-radius: 15px; background: linear-gradient(100deg, #f2eeea 25%, #faf8f6 40%, #f2eeea 60%); background-size: 200% 100%; animation: discovery-shimmer 1.2s ease-in-out infinite; }
@keyframes discovery-shimmer { to { background-position-x: -200%; } }
.discovery-empty { display: grid; justify-items: center; gap: 8px; padding: 45px 20px; border: 1px dashed #e8dfd8; border-radius: 16px; text-align: center; background: white; }
.discovery-empty strong { color: #44454c; font: 800 15px 'Manrope', sans-serif; }
.discovery-empty p { max-width: 470px; margin: 0 0 7px; color: #85868d; font-size: 10px; line-height: 1.7; }
.restaurants-page-heading { padding: 24px 0 14px; }
.restaurant-filter-row { align-items: end; margin-top: 22px; }
.restaurant-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.restaurant-cover-link { height: 183px; }
.restaurant-card-body { padding: 15px; }
.restaurant-card-title { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.restaurant-card-title h3 { margin: 0 0 6px; color: #303137; font: 800 14px 'Manrope', sans-serif; }
.restaurant-card-title > div > span { display: inline-flex; align-items: center; gap: 4px; color: #999aa1; font-size: 9px; }
.restaurant-score { display: grid; min-width: 43px; justify-items: center; padding: 5px 7px; border-radius: 8px; color: #27764d; background: #ecf8f0; font: 800 13px 'Manrope', sans-serif; }
.restaurant-score small { color: #78a58a; font: 700 6px 'DM Sans', sans-serif; text-transform: uppercase; }
.restaurant-card-body > p { min-height: 34px; margin: 11px 0; color: #85868d; font-size: 9px; line-height: 1.6; }
.restaurant-cuisines { display: flex; flex-wrap: wrap; gap: 5px; }
.restaurant-cuisines span { padding: 5px 7px; border-radius: 6px; color: #777982; background: #f6f4f2; font-size: 7px; font-weight: 750; text-transform: capitalize; }
.restaurant-card-bottom { display: flex; align-items: center; justify-content: space-between; gap: 9px; margin-top: 13px; padding-top: 11px; border-top: 1px solid #f0ece8; }
.restaurant-card-bottom > span, .restaurant-card-bottom > a { display: inline-flex; align-items: center; gap: 5px; color: #6f7078; font-size: 8px; font-weight: 800; }
.restaurant-card-bottom > a { color: #d95520; }
.restaurant-detail-page { padding-block: 28px 85px; }
.back-link { display: inline-flex; align-items: center; gap: 7px; margin-bottom: 16px; color: #777982; font-size: 10px; font-weight: 800; }
.back-link:hover { color: var(--orange); }
.restaurant-detail-hero { position: relative; min-height: 330px; overflow: hidden; border-radius: 21px; background: #e8ded5; }
.restaurant-detail-hero > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.restaurant-detail-shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(26,22,19,.83), rgba(26,22,19,.25) 75%), linear-gradient(0deg, rgba(20,18,16,.35), transparent 75%); }
.restaurant-detail-copy { position: absolute; right: 25px; bottom: 27px; left: 30px; max-width: 690px; color: white; }
.restaurant-detail-copy h1 { margin: 13px 0 7px; font: 800 clamp(30px, 4vw, 46px) 'Manrope', sans-serif; letter-spacing: -1.6px; }
.restaurant-detail-copy p { max-width: 550px; margin: 0; color: rgba(255,255,255,.81); font-size: 11px; line-height: 1.7; }
.restaurant-detail-copy > div { display: flex; flex-wrap: wrap; gap: 15px; margin-top: 15px; }
.restaurant-detail-copy > div span { display: inline-flex; align-items: center; gap: 6px; color: rgba(255,255,255,.92); font-size: 9px; font-weight: 750; }
.restaurant-detail-meta-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 17px 0; }
.restaurant-detail-meta-grid > div { display: grid; align-content: start; gap: 8px; min-height: 88px; padding: 14px; border: 1px solid #eee9e5; border-radius: 12px; background: white; }
.restaurant-detail-meta-grid > div > span { color: #a0a1a8; font-size: 7px; font-weight: 850; letter-spacing: .08em; }
.restaurant-detail-meta-grid strong { display: flex; align-items: flex-start; gap: 5px; color: #55565e; font-size: 9px; line-height: 1.6; text-transform: capitalize; }
.restaurant-menu-section { margin-top: 32px; }
.detail-state { min-height: 320px; margin-block: 55px; }
@media (max-width: 1040px) {
  .discovery-dish-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .restaurant-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .restaurant-detail-meta-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .discovery-page { padding-block: 24px 65px; }
  .discovery-page-hero { grid-template-columns: 1fr; gap: 20px; padding-top: 8px; }
  .discovery-page-hero h1, .restaurants-page-heading h1 { font-size: 37px; letter-spacing: -1.9px; }
  .discovery-page-hero p, .restaurants-page-heading p { font-size: 11px; }
  .discovery-hero-art { min-height: 225px; }
  .discovery-notice { margin-bottom: 27px; padding: 12px; }
  .discovery-filter-panel, .restaurant-filter-row { align-items: stretch; }
  .discovery-search { flex-basis: 100%; }
  .filter-select { flex: 1 1 calc(50% - 8px); }
  .filter-select select { width: 100%; }
  .veg-filter, .reset-filter { flex: 1; }
  .discovery-dish-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .discovery-dish-image-link { height: 125px; }
  .discovery-dish-content { padding: 10px; }
  .discovery-dish-content h3 { font-size: 11px; }
  .discovery-dish-content > p { min-height: 43px; font-size: 8px; }
  .discovery-dish-meta { align-items: flex-start; flex-direction: column; gap: 4px; }
  .discovery-loading { grid-template-columns: repeat(2, 1fr); }
  .restaurant-grid { grid-template-columns: 1fr; }
  .restaurant-cover-link { height: 190px; }
  .restaurant-detail-hero { min-height: 310px; }
  .restaurant-detail-copy { right: 18px; bottom: 20px; left: 18px; }
  .restaurant-detail-meta-grid { grid-template-columns: 1fr 1fr; gap: 7px; }
  .restaurant-detail-meta-grid > div { padding: 10px; }
}
@media (prefers-reduced-motion: reduce) {
  .discovery-dish-card, .discovery-restaurant-card, .discovery-dish-image-link img, .restaurant-cover-link img { transition: none; }
  .discovery-loading span { animation: none; }
}

```

## Run Module 3

1. Save all files.
2. Confirm `backend/.env` exists and contains a valid `MONGODB_URI`.
3. From the repository root, install any dependencies not already present:

```bash
npm install
cd backend && npm install && cd ..
```

4. Start MongoDB:

```bash
docker compose up -d mongo
```

5. Seed the demo discovery catalog once:

```bash
npm run seed:discovery
```

6. Start the backend in VS Code Terminal 1:

```bash
npm run dev:api
```

7. Start the frontend in VS Code Terminal 2:

```bash
npm run dev
```

8. Open these pages:

- `http://localhost:5173/trending`
- `http://localhost:5173/restaurants`
- `http://localhost:5173/restaurants/dosa-district`

## API endpoints

- `GET http://localhost:4000/api/discovery/dishes`
- `GET http://localhost:4000/api/discovery/dishes?mealPeriod=breakfast&maxPrice=100&vegetarian=true`
- `GET http://localhost:4000/api/discovery/restaurants`
- `GET http://localhost:4000/api/discovery/restaurants?cuisine=south-indian&sort=budget`
- `GET http://localhost:4000/api/discovery/restaurants/dosa-district`

## Verify with Git

```bash
git status
git add .
git commit -m "module 3: food discovery"
git push
```

## Notes

- Module 3 does not connect to Swiggy. A seeded `isSwiggyListed` flag is only a demo illustration and must not be interpreted as live availability.
- It does not claim the sample rank or score reflects student orders. Real campus rankings require verified CampusLoop order/activity events and privacy-preserving aggregation, which belong to the later intelligence module.
- Full dependency-backed builds and live MongoDB tests must be run on your machine after installing packages and configuring MongoDB.