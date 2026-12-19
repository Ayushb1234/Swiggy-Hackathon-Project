import { Schema, model, models } from 'mongoose';

const restaurantVoteSchema = new Schema(
  {
    suggestion: { type: Schema.Types.ObjectId, ref: 'RestaurantSuggestion', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, select: false },
    voteType: { type: String, enum: ['support', 'would_order'], required: true },
  },
  { timestamps: true },
);

restaurantVoteSchema.index(
  { suggestion: 1, user: 1, voteType: 1 },
  { unique: true, name: 'uniq_gem_vote_per_user_and_type' },
);

export const RestaurantVote = models.RestaurantVote || model('RestaurantVote', restaurantVoteSchema);
