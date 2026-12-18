export type Dish = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  priceLabel: string;
  vegetarian: boolean;
  cuisines: string[];
  image: string;
};

export type MealPeriod = {
  id: string;
  name: string;
  time: string;
  description: string;
  emoji: string;
  searchTerm: string;
};

// Illustrative content only. These are not real-time campus rankings or verified Swiggy prices.
export const dishes: Dish[] = [
  {
    id: 'masala-dosa', name: 'Masala Dosa', category: 'South Indian', description: 'Crisp, golden and filled with spiced potato.', price: 80, priceLabel: 'Ideas from ₹80', vegetarian: true, cuisines: ['south-indian', 'breakfast'],
    image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'veg-momos', name: 'Steamed Veg Momos', category: 'Street food', description: 'Soft dumplings with a punchy chutney.', price: 90, priceLabel: 'Ideas from ₹90', vegetarian: true, cuisines: ['snacks', 'street-food'],
    image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'paneer-roll', name: 'Paneer Kathi Roll', category: 'Quick bites', description: 'A warm wrap with paneer and crunchy veggies.', price: 110, priceLabel: 'Ideas from ₹110', vegetarian: true, cuisines: ['snacks', 'north-indian'],
    image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'veg-biryani', name: 'Veg Dum Biryani', category: 'Comfort food', description: 'Aromatic rice layered with herbs and spices.', price: 140, priceLabel: 'Ideas from ₹140', vegetarian: true, cuisines: ['lunch', 'dinner', 'north-indian'],
    image: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'idli-sambar', name: 'Idli Sambar', category: 'South Indian', description: 'Fluffy idlis with warm, comforting sambar.', price: 65, priceLabel: 'Ideas from ₹65', vegetarian: true, cuisines: ['south-indian', 'breakfast'],
    image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'hakka-noodles', name: 'Veg Hakka Noodles', category: 'Indo-Chinese', description: 'Wok-tossed noodles with colourful vegetables.', price: 120, priceLabel: 'Ideas from ₹120', vegetarian: true, cuisines: ['snacks', 'dinner', 'indo-chinese'],
    image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'chole-bhature', name: 'Chole Bhature', category: 'North Indian', description: 'A hearty classic for a proper hunger break.', price: 100, priceLabel: 'Ideas from ₹100', vegetarian: true, cuisines: ['north-indian', 'lunch'],
    image: 'https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=900&q=85',
  },
  {
    id: 'chicken-biryani', name: 'Chicken Biryani', category: 'Biryani', description: 'A fragrant rice classic with layered spices.', price: 170, priceLabel: 'Ideas from ₹170', vegetarian: false, cuisines: ['lunch', 'dinner'],
    image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=900&q=85',
  },
];

export const foodPreviews = [
  { name: 'Masala dosa', meal: 'Breakfast mood', image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=900&q=85' },
  { name: 'Dum biryani', meal: 'Lunch plans', image: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=900&q=85' },
  { name: 'Steamed momos', meal: 'Evening cravings', image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=900&q=85' },
  { name: 'Paneer roll', meal: 'Quick snack break', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=900&q=85' },
];

export const mealPeriods: MealPeriod[] = [
  { id: 'breakfast', name: 'Breakfast', time: '7 AM — 11 AM', description: 'Idli, dosa, poha & chai.', emoji: '☀️', searchTerm: 'breakfast' },
  { id: 'lunch', name: 'Lunch', time: '11 AM — 3 PM', description: 'Thalis, biryani & filling rolls.', emoji: '🍱', searchTerm: 'lunch' },
  { id: 'snacks', name: 'Evening snacks', time: '3 PM — 7 PM', description: 'Momos, chaats & quick bites.', emoji: '🌤️', searchTerm: 'snacks' },
  { id: 'dinner', name: 'Dinner & late night', time: '7 PM onwards', description: 'Comfort food, noodles & more.', emoji: '🌙', searchTerm: 'dinner' },
];
