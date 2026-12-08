export const VISIT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes sliding deduplication per visitor session
export const VISITOR_COOKIE_NAME = 'nss_vid';

export interface PersistedVisitorAnalytics {
  totalVisits: number;
  uniqueVisitors: number;
  lastVisitAt: string | null;
  knownVisitorIds: string[];
  daily: Record<
    string,
    {
      visits: number;
      visitorIds: string[];
    }
  >;
}

export function createEmptyVisitorAnalytics(): PersistedVisitorAnalytics {
  return {
    totalVisits: 0,
    uniqueVisitors: 0,
    lastVisitAt: null,
    knownVisitorIds: [],
    daily: {},
  };
}

export function isValidVisitorSessionId(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-zA-Z0-9_-]{16,80}$/.test(raw);
}

export function formatUtcDateKey(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

export function recordVisitorSessionEvent(params: {
  state: PersistedVisitorAnalytics;
  visitorId: string;
  nowMs: number;
  sessionLastTrackedMap: Map<string, number>;
}): {
  tracked: boolean;
  totalVisits: number;
  uniqueVisitors: number;
} {
  const { state, visitorId, nowMs, sessionLastTrackedMap } = params;
  const dateKey = formatUtcDateKey(nowMs);
  const prevTrackedAt = sessionLastTrackedMap.get(visitorId) ?? 0;

  if (prevTrackedAt > 0 && nowMs - prevTrackedAt < VISIT_COOLDOWN_MS) {
    return {
      tracked: false,
      totalVisits: state.totalVisits,
      uniqueVisitors: state.uniqueVisitors,
    };
  }

  sessionLastTrackedMap.set(visitorId, nowMs);
  if (sessionLastTrackedMap.size > 10_000) {
    const oldestKey = sessionLastTrackedMap.keys().next().value;
    if (oldestKey) sessionLastTrackedMap.delete(oldestKey);
  }

  const isNewUnique = !state.knownVisitorIds.includes(visitorId);
  if (isNewUnique) {
    state.knownVisitorIds.push(visitorId);
    // Bound historical ID array to keep file compact while preserving total count
    if (state.knownVisitorIds.length > 50_000) {
      state.knownVisitorIds.splice(0, state.knownVisitorIds.length - 50_000);
    }
    state.uniqueVisitors += 1;
  }

  state.totalVisits += 1;
  state.lastVisitAt = new Date(nowMs).toISOString();

  if (!state.daily[dateKey]) {
    state.daily[dateKey] = { visits: 0, visitorIds: [] };
  }
  state.daily[dateKey].visits += 1;
  if (!state.daily[dateKey].visitorIds.includes(visitorId)) {
    state.daily[dateKey].visitorIds.push(visitorId);
  }

  // Prune daily entries older than 90 days to bound state size cleanly
  const allDays = Object.keys(state.daily).sort();
  if (allDays.length > 90) {
    for (const oldDay of allDays.slice(0, allDays.length - 90)) {
      delete state.daily[oldDay];
    }
  }

  return {
    tracked: true,
    totalVisits: state.totalVisits,
    uniqueVisitors: state.uniqueVisitors,
  };
}

export function buildVisitorAnalyticsSummary(
  state: PersistedVisitorAnalytics,
  nowMs = Date.now(),
  daysBack = 30
) {
  const todayKey = formatUtcDateKey(nowMs);
  const todayBucket = state.daily[todayKey];
  const series: { date: string; visits: number; uniqueSessions: number }[] = [];

  for (let offset = daysBack - 1; offset >= 0; offset -= 1) {
    const dayMs = nowMs - offset * 86_400_000;
    const key = formatUtcDateKey(dayMs);
    const bucket = state.daily[key];
    series.push({
      date: key,
      visits: bucket ? bucket.visits : 0,
      uniqueSessions: bucket ? bucket.visitorIds.length : 0,
    });
  }

  const last7DaysVisits = series.slice(-7).reduce((sum, item) => sum + item.visits, 0);

  return {
    totalVisits: state.totalVisits,
    uniqueVisitors: state.uniqueVisitors,
    todayVisits: todayBucket ? todayBucket.visits : 0,
    todayUniqueVisitors: todayBucket ? todayBucket.visitorIds.length : 0,
    last7DaysVisits,
    lastVisitAt: state.lastVisitAt,
    dailySeries: series,
  };
}
