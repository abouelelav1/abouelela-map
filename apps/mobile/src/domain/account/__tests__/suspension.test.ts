import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isSuspendedError, parseAccountStatus, suspensionDaysLeft } from '../suspension';

const NOW = new Date('2026-12-19T12:00:00Z');

describe('account suspension', () => {
  it('treats missing or unsuspended rows as active', () => {
    assert.equal(parseAccountStatus(null, NOW).suspended, false);
    assert.equal(parseAccountStatus([], NOW).suspended, false);
    assert.equal(parseAccountStatus([{ suspended: false }], NOW).suspended, false);
  });

  it('reads a timed suspension and counts days left', () => {
    const s = parseAccountStatus([{ suspended: true, suspended_until: '2026-12-22T11:00:00Z', reason: ' Cheating ' }], NOW);
    assert.deepEqual(s, { suspended: true, until: '2026-12-22T11:00:00Z', reason: 'Cheating' });
    assert.equal(suspensionDaysLeft(s, NOW), 3);
  });

  it('an open-ended suspension has no day count', () => {
    const s = parseAccountStatus({ suspended: true, suspended_until: null, reason: null }, NOW);
    assert.equal(s.suspended, true);
    assert.equal(suspensionDaysLeft(s, NOW), null);
  });

  it('an expired suspension is active again', () => {
    assert.equal(parseAccountStatus([{ suspended: true, suspended_until: '2026-12-01T00:00:00Z' }], NOW).suspended, false);
  });

  it('recognises the server suspension error', () => {
    assert.equal(isSuspendedError({ hint: 'account_suspended', message: 'x' }), true);
    assert.equal(isSuspendedError({ message: 'account suspended' }), true);
    assert.equal(isSuspendedError({ message: 'insufficient coins' }), false);
    assert.equal(isSuspendedError(null), false);
  });
});
