import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSearchTerms, getBudget, getMealPeriod, inferCuisine, inferVegetarian, isFoodRecommendationIntent } from '../src/services/foodQuery.js';

test('reads a budget with or without a currency symbol', () => {
  assert.equal(getBudget('Suggest a filling lunch under ₹120.'), 120);
  assert.equal(getBudget('lunch under 120'), 120);
  assert.equal(getBudget('my budget is 90'), 90);
  assert.equal(getBudget('budget of Rs. 200'), 200);
  assert.equal(getBudget('I have 80 rupees'), 80);
  assert.equal(getBudget('something spicy', 175), 175);
  assert.equal(getBudget('under ₹99999'), 5000);
});

test('does not read "veggie" as a request for egg', () => {
  assert.equal(inferVegetarian('a veggie lunch'), true);
  assert.equal(inferVegetarian('pure veg please'), true);
  assert.equal(inferVegetarian('no chicken please'), true);
  assert.equal(inferVegetarian('non-veg dinner'), false);
  assert.equal(inferVegetarian('egg roll'), false);
  assert.equal(inferVegetarian('something spicy', 'vegetarian'), true);
  assert.equal(inferVegetarian('something spicy', 'all'), undefined);
});

test('keeps only food words as search terms', () => {
  assert.deepEqual(extractSearchTerms('Suggest a filling lunch under ₹120.'), []);
  assert.deepEqual(extractSearchTerms('Show me vegetarian food options around my campus.'), []);
  assert.deepEqual(extractSearchTerms('Find restaurants currently open on Swiggy near my saved address.'), []);
  assert.deepEqual(extractSearchTerms('I am craving momos and paneer rolls'), ['momo', 'paneer', 'roll']);
  assert.deepEqual(extractSearchTerms('do you have sushi?'), ['sushi']);
});

test('infers cuisine, meal period and intent', () => {
  assert.equal(inferCuisine('South Indian breakfast'), 'south-indian');
  assert.equal(inferCuisine('veg biryani'), 'biryani');
  assert.equal(inferCuisine('anything'), undefined);
  assert.equal(getMealPeriod('late night craving'), 'dinner');
  assert.equal(getMealPeriod('anything'), undefined);
  assert.equal(isFoodRecommendationIntent('I want noodles'), true);
  assert.equal(isFoodRecommendationIntent('how is the weather'), false);
});
