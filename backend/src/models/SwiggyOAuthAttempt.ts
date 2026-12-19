import { Schema, model } from 'mongoose';

const swiggyOAuthAttemptSchema = new Schema(
  {
    stateHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    encryptedCodeVerifier: { type: String, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

export const SwiggyOAuthAttempt = model('SwiggyOAuthAttempt', swiggyOAuthAttemptSchema);
