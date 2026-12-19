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
