import { Schema, model } from 'mongoose';

const campusAnalyticsConsentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    enabled: { type: Boolean, default: false, index: true },
    enabledAt: { type: Date, default: null },
    disabledAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const CampusAnalyticsConsent = model('CampusAnalyticsConsent', campusAnalyticsConsentSchema);
