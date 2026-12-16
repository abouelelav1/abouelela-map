import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseStatusFilter,
  REJECT_MAX,
  REJECT_MIN,
  validateExternalRef,
  validateRejectReason,
} from './payments';

describe('payments domain validation', () => {
  it('parses status filter safely with awaiting_receipt fallback', () => {
    assert.equal(parseStatusFilter(undefined), 'all');
    assert.equal(parseStatusFilter('all'), 'all');
    assert.equal(parseStatusFilter('pending'), 'pending');
    assert.equal(parseStatusFilter('completed'), 'completed');
    assert.equal(parseStatusFilter('rejected'), 'rejected');
    assert.equal(parseStatusFilter('invalid_status'), 'awaiting_receipt');
  });

  it('validates external payment reference length (4..120)', () => {
    assert.deepEqual(validateExternalRef('  abc '), { ok: false, error: 'bad_ref' });
    assert.deepEqual(validateExternalRef('x'.repeat(121)), { ok: false, error: 'bad_ref' });
    assert.deepEqual(validateExternalRef('  INSTAPAY-998877  '), {
      ok: true,
      ref: 'INSTAPAY-998877',
    });
  });

  it('validates rejection reason bounds', () => {
    assert.deepEqual(validateRejectReason(' '.repeat(REJECT_MIN)), { ok: false, error: 'bad_reason' });
    assert.deepEqual(validateRejectReason('a'.repeat(REJECT_MIN - 1)), { ok: false, error: 'bad_reason' });
    assert.deepEqual(validateRejectReason('a'.repeat(REJECT_MAX + 1)), { ok: false, error: 'bad_reason' });
    assert.deepEqual(validateRejectReason('  Invalid receipt screenshot  '), {
      ok: true,
      reason: 'Invalid receipt screenshot',
    });
  });
});