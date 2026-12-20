import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canRequestReschedule,
  checkInPhase,
  isValidRescheduleTime,
  mapMatchOpsError,
  parseMyMatchState,
  rescheduleOptions,
  type MyMatch,
} from '../matchOps';

const NOW = new Date('2026-12-20T18:00:00Z');
const base: MyMatch = {
  id: 'm1',
  round: 1,
  status: 'ready',
  side: 'a',
  opponentRegistrationId: 'r2',
  scheduledAt: '2026-12-20T18:10:00Z',
  checkedInMe: false,
  checkedInOpponent: false,
  checkinOpensAt: '2026-12-20T17:40:00Z',
  checkinClosesAt: '2026-12-20T18:25:00Z',
  needsReferee: false,
  reschedule: null,
};

describe('match operations', () => {
  it('parses the server state', () => {
    const s = parseMyMatchState({
      registration_status: 'registered',
      tournament_status: 'in_progress',
      can_withdraw: true,
      match: { id: 'm1', round: 2, status: 'ready', side: 'b', checked_in_me: true, reschedule: { id: 'q', proposed_at: '2026-12-21T19:00:00Z', mine: false } },
    });
    assert.equal(s?.canWithdraw, true);
    assert.equal(s?.match?.side, 'b');
    assert.equal(s?.match?.checkedInMe, true);
    assert.equal(s?.match?.reschedule?.mine, false);
    assert.equal(parseMyMatchState(null), null);
    assert.equal(parseMyMatchState({ match: null })?.match, null);
  });

  it('computes the check-in phase', () => {
    assert.equal(checkInPhase(base, NOW), 'open');
    assert.equal(checkInPhase(base, new Date('2026-12-20T17:00:00Z')), 'not_open');
    assert.equal(checkInPhase(base, new Date('2026-12-20T18:30:00Z')), 'closed');
    assert.equal(checkInPhase({ ...base, checkedInMe: true }, NOW), 'checked_in');
    assert.equal(checkInPhase({ ...base, scheduledAt: null, checkinOpensAt: null, checkinClosesAt: null }, NOW), 'unscheduled');
  });

  it('validates reschedule times and options', () => {
    assert.equal(isValidRescheduleTime(new Date(NOW.getTime() + 30 * 60_000), NOW), false);
    assert.equal(isValidRescheduleTime(new Date(NOW.getTime() + 2 * 3600_000), NOW), true);
    assert.equal(isValidRescheduleTime(new Date(NOW.getTime() + 8 * 86400_000), NOW), false);
    const opts = rescheduleOptions(NOW);
    assert.ok(opts.length >= 3);
    assert.ok(opts.every((o) => isValidRescheduleTime(o.at, NOW)));
    assert.equal(canRequestReschedule(base), true);
    assert.equal(canRequestReschedule({ ...base, reschedule: { id: 'x', proposedAt: '', note: null, mine: true } }), false);
    assert.equal(canRequestReschedule({ ...base, status: 'awaiting_confirmation' }), false);
  });

  it('maps server errors', () => {
    assert.equal(mapMatchOpsError({ message: 'x', hint: 'bad_time' }), 'bad_time');
    assert.equal(mapMatchOpsError({ message: 'check-in is not open' }), 'checkin_closed');
    assert.equal(mapMatchOpsError({ message: 'only the opposing captain can respond' }), 'not_allowed');
    assert.equal(mapMatchOpsError(null), 'unknown');
  });
});
