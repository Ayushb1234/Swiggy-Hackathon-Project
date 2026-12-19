import { Schema, model, models } from 'mongoose';

const dishSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true },
    description: { type: String, required: true, maxlength: 400 },
    price: { type: Number, required: true, min: 0 },
    isVegetarian: { type: Boolean, default: true },
    cuisines: { type: [String], default: [] },
    mealPeriods: { type: [String], default: [] },
    image: { type: String, required: true },
    restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    samplePopularityScore: { type: Number, default: 0, min: 0, max: 100 },
    sampleTrendChange: { type: Number, default: 0, min: -100, max: 100 },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true },
);

dishSchema.index({ name: 'text', description: 'text', category: 'text', cuisines: 'text' });

export const Dish = models.Dish || model('Dish', dishSchema);
