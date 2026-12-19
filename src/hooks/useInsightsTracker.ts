import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { recordInsightEvent, type InsightEvent } from '../lib/insightsApi';

export function useInsightsTracker() {
  const { token } = useAuth();
  return useCallback((event: InsightEvent) => {
    if (!token) return;
    void recordInsightEvent(token, event).catch(() => {
      // Activity tracking is best-effort and must never block food discovery.
    });
  }, [token]);
}
