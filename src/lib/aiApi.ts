import { apiRequest } from './api';

export type AiChatMessage = { role: 'user' | 'assistant'; content: string };

export type AiDishRecommendation = {
  _id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  isVegetarian: boolean;
  restaurant?: { name?: string; slug?: string; locality?: string };
};

export type AiRestaurantRecommendation = {
  _id: string;
  name: string;
  slug: string;
  locality: string;
  cuisines: string[];
  priceForTwo: number;
  coverImage: string;
};

export type AiSwiggyDish = {
  id?: string;
  name: string;
  price?: number;
  isVeg?: boolean;
  description?: string;
  imageUrl?: string;
  restaurantId?: string;
  restaurantName?: string;
  restaurantAreaName?: string;
};

export type AiSwiggyRestaurant = {
  id?: string;
  name: string;
  cuisines?: string[];
  avgRating?: number;
  costForTwo?: string;
  areaName?: string;
  distanceKm?: number;
  deliveryTimeMinutes?: number;
  offer?: string;
  imageUrl?: string;
  availabilityStatus?: string;
};

export type AiRecommendations = {
  dishes: AiDishRecommendation[];
  restaurants: AiRestaurantRecommendation[];
  swiggyRestaurants: AiSwiggyRestaurant[];
  swiggyDishes: AiSwiggyDish[];
};

export type AiChatResponse = {
  reply: string;
  aiMode: 'openai' | 'demo';
  swiggySearchAvailable: boolean;
  recommendations: AiRecommendations;
};

export type AiStatus = {
  aiMode: 'openai' | 'demo';
  openAiConfigured: boolean;
  swiggySearchAvailable: boolean;
  swiggyConnected: boolean;
  hasSelectedAddress: boolean;
};

export function getAiStatus(token: string) {
  return apiRequest<AiStatus>('/ai/status', { token });
}

export function sendAiMessage(token: string, messages: AiChatMessage[]) {
  return apiRequest<AiChatResponse>('/ai/chat', { method: 'POST', token, body: { messages } });
}
