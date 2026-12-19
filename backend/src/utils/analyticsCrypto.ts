import { createHmac } from 'node:crypto';

function analyticsKey() {
  const raw = process.env.ANALYTICS_HMAC_KEY;
  if (!raw) throw new Error('ANALYTICS_HMAC_KEY is not configured.');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('ANALYTICS_HMAC_KEY must decode to exactly 32 bytes.');
  return key;
}

export function analyticsKeyIsValid() {
  try { analyticsKey(); return true; } catch { return false; }
}

function normalizeCampusPart(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export function campusAnalyticsKey(college: string, campusLocation: string) {
  const scope = `${normalizeCampusPart(college)}|${normalizeCampusPart(campusLocation)}`;
  return createHmac('sha256', analyticsKey()).update(`campusloop-campus:${scope}`).digest('hex');
}

export function activityContributorKey(userId: string) {
  return createHmac('sha256', analyticsKey()).update(`campusloop-activity-contributor:${userId}`).digest('hex');
}

export function activityEventFingerprint(userId: string, eventType: string, dimensionType: string, dimensionValue: string, dateBucket: string, timeWindow: number) {
  return createHmac('sha256', analyticsKey())
    .update(`campusloop-activity-event:${userId}:${eventType}:${dimensionType}:${dimensionValue}:${dateBucket}:${timeWindow}`)
    .digest('hex');
}
