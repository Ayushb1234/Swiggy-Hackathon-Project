import type { Dish } from '../data/food';

export type DiscoveryFilter = 'all' | 'veg' | 'under-100' | 'south-indian' | 'snacks';

export function filterDishes(items: Dish[], options: { query?: string; filter?: DiscoveryFilter } = {}): Dish[] {
  const rawQuery = options.query?.trim().toLowerCase() ?? '';
  const filter = options.filter ?? 'all';
  const priceMatch = rawQuery.match(/under\s*(?:₹|rs\.?\s*)?(\d+)/i);
  const maxPrice = priceMatch ? Number(priceMatch[1]) : undefined;
  const wantsNonVegetarian = /\bnon[\s-]?veg(?:etarian)?\b/.test(rawQuery);
  const wantsVegetarian = !wantsNonVegetarian && /\b(veg|vegetarian)\b/.test(rawQuery);
  const mealMatch = rawQuery.match(/\b(breakfast|lunch|snacks?|dinner|late[ -]?night)\b/);
  const mealWord = mealMatch?.[1].replace(/[ -]/g, '');
  const meal = mealWord === 'latenight' ? 'dinner' : mealWord === 'snack' || mealWord === 'snacks' ? 'snacks' : mealWord;

  const cleanedQuery = rawQuery
    .replace(/under\s*(?:₹|rs\.?\s*)?\d+/i, ' ')
    .replace(/\bnon[\s-]?veg(?:etarian)?\b/g, ' ')
    .replace(/\b(veg|vegetarian|breakfast|lunch|snacks?|dinner|late[ -]?night|bites|food|ideas|dishes)\b/g, ' ')
    .replace(/[₹,]/g, ' ');
  const terms = cleanedQuery.split(/\s+/).filter(Boolean);

  return items.filter((dish) => {
    const searchableText = [dish.name, dish.category, dish.description, ...dish.cuisines].join(' ').toLowerCase();
    const matchesWords = terms.every((term) => searchableText.includes(term));
    const matchesInferredPrice = maxPrice === undefined || dish.price < maxPrice;
    const matchesInferredDiet = wantsNonVegetarian ? !dish.vegetarian : !wantsVegetarian || dish.vegetarian;
    const matchesInferredMeal = !meal || dish.cuisines.includes(meal);

    const matchesFilter = filter === 'all'
      || (filter === 'veg' && dish.vegetarian)
      || (filter === 'under-100' && dish.price < 100)
      || (filter === 'south-indian' && dish.cuisines.includes('south-indian'))
      || (filter === 'snacks' && dish.cuisines.includes('snacks'));

    return matchesWords && matchesInferredPrice && matchesInferredDiet && matchesInferredMeal && matchesFilter;
  });
}
