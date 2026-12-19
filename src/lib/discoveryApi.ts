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
