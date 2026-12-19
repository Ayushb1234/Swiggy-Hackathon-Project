import { apiRequest } from './api';

export type InsightConsent = { enabled: boolean; updatedAt: string | null; privacyThreshold: number };
export type InsightEvent = {
  eventType: 'meal_period_view' | 'filter_selection' | 'restaurant_view';
  dimensionType: 'meal_period' | 'cuisine' | 'budget_bucket' | 'restaurant';
  dimensionValue: string;
};

export type InsightOverview = {
  rangeDays: number;
  campus: { college: string; campusLocation: string };
  privacy: { minimumDistinctContributors: number; suppressedWhenBelowThreshold: boolean };
  metrics: {
    registeredStudents: number | null;
    registeredStudentsSuppressed: boolean;
    discoveryContributors: number | null;
    discoveryContributorsSuppressed: boolean;
    swiggyContributors: number | null;
    swiggyContributorsSuppressed: boolean;
    contributedDishLines: number | null;
  };
  topDishes: Array<{ dishName: string; restaurantName: string; units: number; contributorCount: number }>;
  topRestaurants: Array<{ restaurantName: string; units: number; contributorCount: number }>;
  mealPeriods: Array<{ mealPeriod: string; units: number; contributorCount: number }>;
  dailyTrend: Array<{ date: string; units: number; contributorCount: number }>;
  cuisineInterest: Array<{ cuisine: string; events: number; contributorCount: number }>;
  budgetDistribution: Array<{ budgetBucket: string; events: number; contributorCount: number }>;
  localGemDemand: Array<{ id: string; name: string; locality: string; cuisines: string[]; priceMin: number; priceMax: number; status: string; supportCount: number; wouldOrderCount: number; contributorCount: number }>;
  directionalForecast: null | { direction: 'increasing' | 'decreasing' | 'steady'; changePct: number; confidence: 'low' | 'medium' | 'high'; contributorCount: number; method: string; disclaimer: string };
  dataSources: Array<{ key: string; label: string; description: string }>;
  generatedAt: string;
};

export function fetchInsightConsent(token: string) {
  return apiRequest<InsightConsent>('/insights/consent', { token });
}

export function updateInsightConsent(token: string, enabled: boolean) {
  return apiRequest<{ enabled: boolean; message: string }>('/insights/consent', { method: 'PATCH', token, body: { enabled } });
}

export function fetchInsightOverview(token: string, days: 7 | 30) {
  return apiRequest<InsightOverview>(`/insights/overview?days=${days}`, { token });
}

export function recordInsightEvent(token: string, event: InsightEvent) {
  return apiRequest<{ recorded: boolean; reason: string }>('/insights/events', { method: 'POST', token, body: event });
}
