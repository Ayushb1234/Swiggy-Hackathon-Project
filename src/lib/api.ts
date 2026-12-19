export type StudentPreferences = {
  foodType: 'all' | 'vegetarian' | 'non-vegetarian';
  cuisines: string[];
  budgetPerMeal: number;
  dietaryPreferences: string[];
  favouriteRestaurants: string[];
  preferredMealPeriods: string[];
};

export type StudentUser = {
  id: string;
  fullName: string;
  email: string;
  role: 'student' | 'admin' | 'partner';
  college: string;
  campusLocation: string;
  studentVerified: boolean;
  onboardingCompleted: boolean;
  preferences: StudentPreferences;
  createdAt?: string;
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  token?: string | null;
  body?: unknown;
} = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error('Cannot reach CampusLoop API. Check that the backend is running on port 4000.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(payload.message || `Request failed (${response.status}).`, response.status);
  return payload as T;
}
