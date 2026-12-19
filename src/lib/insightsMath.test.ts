import { describe, expect, it } from 'vitest';
import { budgetBucketForPrice, formatInsightValue } from './insightsMath';

describe('Module 7 insight helpers', () => {
  it('maps selected price caps to coarse budget buckets', () => {
    expect(budgetBucketForPrice(100)).toBe('under_100');
    expect(budgetBucketForPrice(150)).toBe('100_150');
    expect(budgetBucketForPrice(200)).toBe('150_200');
    expect(budgetBucketForPrice('')).toBe('');
  });

  it('suppresses missing values and formats visible counts', () => {
    expect(formatInsightValue(null)).toBe('Hidden until at least 5 contributors');
    expect(formatInsightValue(1250)).toBe('1,250');
  });
});
