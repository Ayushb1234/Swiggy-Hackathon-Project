export type Confidence = 'low' | 'medium' | 'high';

export function privacySafe(contributorCount: number, threshold = 5) {
  return Number.isFinite(contributorCount) && contributorCount >= threshold;
}

export function buildDirectionalForecast(recentUnits: number, previousUnits: number, contributorCount: number) {
  if (!privacySafe(contributorCount)) return null;
  const changePct = previousUnits > 0
    ? Math.round(((recentUnits - previousUnits) / previousUnits) * 100)
    : recentUnits > 0 ? 100 : 0;
  const direction = changePct > 10 ? 'increasing' : changePct < -10 ? 'decreasing' : 'steady';
  const confidence: Confidence = contributorCount >= 20 ? 'high' : contributorCount >= 10 ? 'medium' : 'low';
  return {
    direction,
    changePct,
    confidence,
    contributorCount,
    method: 'directional-heuristic',
    disclaimer: 'This is a directional estimate from consented historical signals, not a guaranteed order forecast.',
  };
}
