export function formatInsightValue(value: number | null, minimumContributors = 5) {
  if (value === null || !Number.isFinite(value)) return `Hidden until at least ${minimumContributors} contributors`;
  return value.toLocaleString('en-IN');
}

export function budgetBucketForPrice(maxPrice: number | '') {
  if (maxPrice === 100) return 'under_100';
  if (maxPrice === 150) return '100_150';
  if (maxPrice === 200) return '150_200';
  return '';
}
