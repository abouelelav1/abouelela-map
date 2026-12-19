import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_PREFS, categoryForKind, formatHour, isQuietHour, nextHour, parsePrefs, prefsRow } from '../preferences';

describe('notification preferences', () => {
  it('defaults to everything on, no quiet hours', () => {
    assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
  });

  it('drops half-set quiet hours', () => {
    const p = parsePrefs({ quiet_start: 23, quiet_end: null, announcements: false });
    assert.equal(p.quietStart, null);
    assert.equal(p.announcements, false);
    assert.equal(prefsRow('u', { ...DEFAULT_PREFS, quietStart: 22, quietEnd: null }).quiet_start, null);
  });

  it('maps kinds to categories (account notices always on)', () => {
    assert.equal(categoryForKind('match_resolved'), 'tournaments');
    assert.equal(categoryForKind('support_reply'), 'support');
    assert.equal(categoryForKind('announcement'), 'announcements');
    assert.equal(categoryForKind('gift'), 'account');
    assert.equal(categoryForKind('account_notice'), 'account');
  });

  it('quiet hours match the server rule', () => {
    assert.equal(isQuietHour(23, 8, 23), true);
    assert.equal(isQuietHour(23, 8, 7), true);
    assert.equal(isQuietHour(23, 8, 8), false);
    assert.equal(isQuietHour(23, 8, 12), false);
    assert.equal(isQuietHour(1, 6, 3), true);
    assert.equal(isQuietHour(5, 5, 5), false);
    assert.equal(isQuietHour(null, null, 3), false);
  });

  it('steps and formats hours', () => {
    assert.equal(nextHour(23, 1), 0);
    assert.equal(nextHour(0, -1), 23);
    assert.equal(formatHour(0, 'en'), '12 AM');
    assert.equal(formatHour(13, 'ar'), '1 م');
  });
});
