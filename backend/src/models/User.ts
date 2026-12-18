import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

const preferencesSchema = new Schema(
  {
    foodType: { type: String, enum: ['all', 'vegetarian', 'non-vegetarian'], default: 'all' },
    cuisines: { type: [String], default: [] },
    budgetPerMeal: { type: Number, min: 30, max: 5000, default: 150 },
    dietaryPreferences: { type: [String], default: [] },
    favouriteRestaurants: { type: [String], default: [] },
    preferredMealPeriods: { type: [String], default: [] },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'admin', 'partner'], default: 'student' },
    college: { type: String, required: true, trim: true, maxlength: 120 },
    campusLocation: { type: String, required: true, trim: true, maxlength: 120 },
    studentVerified: { type: Boolean, default: false },
    onboardingCompleted: { type: Boolean, default: false },
    preferences: { type: preferencesSchema, default: () => ({}) },
  },
  { timestamps: true },
);

export type UserDocument = HydratedDocument<InferSchemaType<typeof userSchema>>;

export const User = model('User', userSchema);
