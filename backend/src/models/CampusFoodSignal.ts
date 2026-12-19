import { Schema, model, models } from 'mongoose';

const campusFoodSignalSchema = new Schema(
  {
    // Pseudonymous HMAC, not a CampusLoop user id or email.
    contributorKey: { type: String, required: true, index: true },
    // Campus scope is an HMAC. Older signals without a campusKey stay excluded until re-synced.
    campusKey: { type: String, default: '', index: true },
    // HMAC fingerprint prevents re-importing the same order line without storing its order id.
    sourceFingerprint: { type: String, required: true, unique: true },
    restaurantName: { type: String, required: true, maxlength: 120 },
    dishName: { type: String, required: true, maxlength: 120 },
    quantity: { type: Number, required: true, min: 1, max: 100 },
    mealPeriod: { type: String, enum: ['breakfast', 'lunch', 'snacks', 'dinner'], required: true },
    dateBucket: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  },
  { timestamps: true },
);

campusFoodSignalSchema.index({ campusKey: 1, dateBucket: 1, mealPeriod: 1, dishName: 1 });
export const CampusFoodSignal = models.CampusFoodSignal || model('CampusFoodSignal', campusFoodSignalSchema);
