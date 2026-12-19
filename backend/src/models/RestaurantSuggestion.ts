import { Schema, model, models } from 'mongoose';

export const RESTAURANT_SUGGESTION_STATUSES = [
  'submitted',
  'under_review',
  'community_verified',
  'contact_pending',
  'partner_onboarding',
  'listed_on_swiggy',
  'not_proceeding',
] as const;

const restaurantSuggestionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, index: true },
    normalizedName: { type: String, required: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    address: { type: String, required: true, trim: true, maxlength: 250 },
    locality: { type: String, required: true, trim: true, maxlength: 120 },
    normalizedLocality: { type: String, required: true, maxlength: 120 },
    // Intentionally excluded from ordinary queries and public responses.
    contactPhonePrivate: { type: String, required: true, select: false },
    cuisines: { type: [String], default: [] },
    popularDishes: { type: [String], default: [] },
    priceMin: { type: Number, required: true, min: 0, max: 50000 },
    priceMax: { type: Number, required: true, min: 0, max: 50000 },
    mapsUrl: { type: String, default: '', maxlength: 500 },
    whyStudentsLove: { type: String, required: true, trim: true, maxlength: 600 },
    imageUrl: { type: String, default: '', maxlength: 1000 },
    college: { type: String, required: true, trim: true, maxlength: 120, index: true },
    campusLocation: { type: String, required: true, trim: true, maxlength: 120, index: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, select: false },
    status: {
      type: String,
      enum: [...RESTAURANT_SUGGESTION_STATUSES],
      default: 'submitted',
      index: true,
    },
    reviewNote: { type: String, default: '', maxlength: 1000, select: false },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', select: false },
    isHidden: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

// Prevent duplicate suggestions for the same campus, restaurant and locality.
restaurantSuggestionSchema.index(
  { college: 1, campusLocation: 1, normalizedName: 1, normalizedLocality: 1 },
  { unique: true, name: 'uniq_gem_campus_restaurant_locality' },
);
restaurantSuggestionSchema.index({ name: 'text', description: 'text', locality: 'text', cuisines: 'text' });

export const RestaurantSuggestion =
  models.RestaurantSuggestion || model('RestaurantSuggestion', restaurantSuggestionSchema);
