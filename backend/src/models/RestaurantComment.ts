import { Schema, model, models } from 'mongoose';

const restaurantCommentSchema = new Schema(
  {
    suggestion: { type: Schema.Types.ObjectId, ref: 'RestaurantSuggestion', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, select: false },
    authorName: { type: String, required: true, trim: true, maxlength: 80 },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    isHidden: { type: Boolean, default: false, index: true },
    hiddenBy: { type: Schema.Types.ObjectId, ref: 'User', select: false },
    hiddenAt: { type: Date, default: null },
  },
  { timestamps: true },
);

restaurantCommentSchema.index({ suggestion: 1, createdAt: -1 });

export const RestaurantComment = models.RestaurantComment || model('RestaurantComment', restaurantCommentSchema);
