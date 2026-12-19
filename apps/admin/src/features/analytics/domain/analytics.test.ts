import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { activeSummary, funnelRows, pct, retentionTotals } from './analytics';

describe('admin analytics domain', () => {
  it('formats percentages', () => {
    assert.equal(pct(1, 3), '33.3%');
    assert.equal(pct(0, 0), '—');
  });

  it('summarizes daily actives', () => {
    const s = activeSummary([
      { day: '2026-12-18', installs: 10, users: 4, events: 100 },
      { day: '2026-12-19', installs: 20, users: 8, events: 300 },
    ]);
    assert.equal(s.today, 20);
    assert.equal(s.todayUsers, 8);
    assert.equal(s.avg7, 15);
    assert.equal(s.events30, 400);
  });

  it('weights retention by cohorts old enough', () => {
    const r = retentionTotals(
      [
        { cohort: '2026-12-01', installs: 10, d1: 5, d7: 2, d30: 0 },
        { cohort: '2026-12-18', installs: 10, d1: 1, d7: 0, d30: 0 },
        { cohort: '2026-12-19', installs: 50, d1: 0, d7: 0, d30: 0 },
      ],
      '2026-12-19',
    );
    assert.equal(r.d1, '30%');
    assert.equal(r.d7, '20%');
    assert.equal(r.d30, '—');
  });

  it('computes funnel conversion', () => {
    const rows = funnelRows([
      { step: 1, name: 'app_open', installs: 100 },
      { step: 2, name: 'screen_view', installs: 80 },
      { step: 3, name: 'tournament_registered', installs: 20 },
    ]);
    assert.equal(rows[2]?.fromStart, '20%');
    assert.equal(rows[2]?.fromPrevious, '25%');
  });
});
