import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVisitorAnalyticsSummary,
  createEmptyVisitorAnalytics,
  isValidVisitorSessionId,
  recordVisitorSessionEvent,
  VISIT_COOLDOWN_MS,
} from './visitorAnalytics.ts';

describe('Visitor analytics deduplication and daily aggregation', () => {
  it('validates visitor session IDs strictly', () => {
    assert.equal(isValidVisitorSessionId('nss_session_1234567890'), true);
    assert.equal(isValidVisitorSessionId('short'), false);
    assert.equal(isValidVisitorSessionId('../etc/passwd_attack'), false);
    assert.equal(isValidVisitorSessionId(null), false);
  });

  it('deduplicates repeated hits from the same session within the 30-minute cooldown', () => {
    const state = createEmptyVisitorAnalytics();
    const sessionLastTrackedMap = new Map<string, number>();
    const startMs = Date.UTC(2026, 9, 10, 10, 0, 0);

    const first = recordVisitorSessionEvent({
      state,
      visitorId: 'visitor_session_alpha_1',
      nowMs: startMs,
      sessionLastTrackedMap,
    });
    assert.deepEqual(first, { tracked: true, totalVisits: 1, uniqueVisitors: 1 });

    // Immediate reload 2 minutes later is ignored
    const duplicate = recordVisitorSessionEvent({
      state,
      visitorId: 'visitor_session_alpha_1',
      nowMs: startMs + 2 * 60 * 1000,
      sessionLastTrackedMap,
    });
    assert.deepEqual(duplicate, { tracked: false, totalVisits: 1, uniqueVisitors: 1 });

    // Distinct visitor session increments both totalVisits and uniqueVisitors
    const secondVisitor = recordVisitorSessionEvent({
      state,
      visitorId: 'visitor_session_beta_2',
      nowMs: startMs + 5 * 60 * 1000,
      sessionLastTrackedMap,
    });
    assert.deepEqual(secondVisitor, { tracked: true, totalVisits: 2, uniqueVisitors: 2 });

    // Original visitor returning after cooldown increments totalVisits without double-counting uniqueVisitors
    const returningAfterCooldown = recordVisitorSessionEvent({
      state,
      visitorId: 'visitor_session_alpha_1',
      nowMs: startMs + VISIT_COOLDOWN_MS + 1000,
      sessionLastTrackedMap,
    });
    assert.deepEqual(returningAfterCooldown, { tracked: true, totalVisits: 3, uniqueVisitors: 2 });
  });

  it('builds today, 7-day, and daily trend summaries accurately', () => {
    const state = createEmptyVisitorAnalytics();
    const sessionLastTrackedMap = new Map<string, number>();
    const day1 = Date.UTC(2026, 9, 8, 9, 0, 0);
    const day2 = Date.UTC(2026, 9, 10, 11, 0, 0);

    recordVisitorSessionEvent({ state, visitorId: 'visitor_session_alpha_1', nowMs: day1, sessionLastTrackedMap });
    recordVisitorSessionEvent({ state, visitorId: 'visitor_session_alpha_1', nowMs: day2, sessionLastTrackedMap });
    recordVisitorSessionEvent({ state, visitorId: 'visitor_session_beta_2', nowMs: day2 + 1000, sessionLastTrackedMap });

    const summary = buildVisitorAnalyticsSummary(state, day2 + 2000, 7);
    assert.equal(summary.totalVisits, 3);
    assert.equal(summary.uniqueVisitors, 2);
    assert.equal(summary.todayVisits, 2);
    assert.equal(summary.todayUniqueVisitors, 2);
    assert.equal(summary.last7DaysVisits, 3);
    assert.equal(summary.dailySeries.length, 7);
    assert.equal(summary.dailySeries[6].date, '2026-10-10');
    assert.equal(summary.dailySeries[6].visits, 2);
  });
});
