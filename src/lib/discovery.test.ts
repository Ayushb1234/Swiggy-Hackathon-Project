import { describe, expect, it } from 'vitest';
import { dishes } from '../data/food';
import { filterDishes } from './discovery';

describe('filterDishes', () => {
  it('returns all sample dishes without filters', () => {
    expect(filterDishes(dishes)).toHaveLength(dishes.length);
  });

  it('filters vegetarian dishes', () => {
    expect(filterDishes(dishes, { filter: 'veg' }).every((dish) => dish.vegetarian)).toBe(true);
  });

  it('filters dishes below ₹100', () => {
    const result = filterDishes(dishes, { filter: 'under-100' });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((dish) => dish.price < 100)).toBe(true);
  });

  it('matches a case-insensitive search across names and descriptions', () => {
    expect(filterDishes(dishes, { query: 'MOMOS' }).map((dish) => dish.id)).toContain('veg-momos');
  });

  it('understands a budget phrase in a search query', () => {
    const result = filterDishes(dishes, { query: 'Dosa under ₹100' });
    expect(result.map((dish) => dish.id)).toContain('masala-dosa');
    expect(result.every((dish) => dish.price < 100)).toBe(true);
  });

  it('does not treat a non-veg search as vegetarian', () => {
    for (const query of ['non veg', 'Non-veg biryani', 'nonveg']) {
      const result = filterDishes(dishes, { query });
      expect(result.map((dish) => dish.id)).toEqual(['chicken-biryani']);
    }
  });

  it('understands vegetarian and meal-period words together', () => {
    const result = filterDishes(dishes, { query: 'Veg lunch' });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((dish) => dish.vegetarian && dish.cuisines.includes('lunch'))).toBe(true);
  });
});
