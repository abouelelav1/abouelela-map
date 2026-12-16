import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseSupportStatusFilter,
  REPLY_MAX,
  validateStaffReply,
  validateTicketMetaUpdate,
} from './support';

describe('admin support tickets domain', () => {
  it('parses status filter safely', () => {
    assert.equal(parseSupportStatusFilter(undefined), 'all');
    assert.equal(parseSupportStatusFilter('all'), 'all');
    assert.equal(parseSupportStatusFilter('awaiting_user'), 'awaiting_user');
    assert.equal(parseSupportStatusFilter('invalid'), 'open');
  });

  it('validates staff reply length and target status', () => {
    assert.deepEqual(validateStaffReply('   ', 'awaiting_user'), { ok: false, error: 'bad_reply' });
    assert.deepEqual(validateStaffReply('x'.repeat(REPLY_MAX + 1), 'awaiting_user'), { ok: false, error: 'bad_reply' });
    assert.deepEqual(validateStaffReply('Checked your receipt', 'invalid'), { ok: false, error: 'bad_status' });
    assert.deepEqual(validateStaffReply('  Done, verified!  ', 'resolved'), {
      ok: true,
      body: 'Done, verified!',
      nextStatus: 'resolved',
    });
  });

  it('validates ticket status and priority updates', () => {
    assert.deepEqual(validateTicketMetaUpdate('in_progress', 'high'), {
      ok: true,
      status: 'in_progress',
      priority: 'high',
    });
    assert.deepEqual(validateTicketMetaUpdate('bad', 'normal'), { ok: false, error: 'bad_status' });
    assert.deepEqual(validateTicketMetaUpdate('open', 'critical'), { ok: false, error: 'bad_priority' });
  });
});
