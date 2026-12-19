import { Schema, model, type InferSchemaType } from 'mongoose';

const swiggyConnectionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    encryptedAccessToken: { type: String, required: true, select: false },
    encryptedRefreshToken: { type: String, required: true, select: false },
    accessTokenExpiresAt: { type: Date, required: true },
    selectedAddressId: { type: String, default: null },
    analyticsConsent: { type: Boolean, default: false },
    lastContributionSyncAt: { type: Date, default: null },
    connectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export type SwiggyConnectionShape = InferSchemaType<typeof swiggyConnectionSchema>;
export const SwiggyConnection = model('SwiggyConnection', swiggyConnectionSchema);
