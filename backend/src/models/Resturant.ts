import { Schema, model, models } from 'mongoose';

const restaurantSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, maxlength: 500 },
    locality: { type: String, required: true, maxlength: 120 },
    address: { type: String, required: true, maxlength: 250 },
    cuisines: { type: [String], default: [] },
    priceForTwo: { type: Number, required: true, min: 0 },
    priceBand: { type: String, required: true },
    coverImage: { type: String, required: true },
    isSwiggyListed: { type: Boolean, default: false },
    openingNote: { type: String, default: 'Check with the restaurant for current hours.' },
    samplePopularityScore: { type: Number, default: 0, min: 0, max: 100 },
    sampleInteractionCount: { type: Number, default: 0, min: 0 },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

restaurantSchema.index({ name: 'text', description: 'text', locality: 'text', cuisines: 'text' });

export const Restaurant = models.Restaurant || model('Restaurant', restaurantSchema);
