import { Schema, model, models } from 'mongoose';

const campusActivityEventSchema = new Schema(
  {
    // Both identifiers are keyed HMACs. No user ID, email or free-text search is retained.
    campusKey: { type: String, required: true, index: true },
    contributorKey: { type: String, required: true, index: true },
    eventFingerprint: { type: String, required: true, unique: true },
    eventType: { type: String, enum: ['meal_period_view', 'filter_selection', 'restaurant_view'], required: true },
    dimensionType: { type: String, enum: ['meal_period', 'cuisine', 'budget_bucket', 'restaurant'], required: true },
    dimensionValue: { type: String, required: true, maxlength: 80 },
    dateBucket: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  },
  { timestamps: true },
);

campusActivityEventSchema.index({ campusKey: 1, dateBucket: 1, dimensionType: 1, dimensionValue: 1 });
export const CampusActivityEvent = models.CampusActivityEvent || model('CampusActivityEvent', campusActivityEventSchema);
