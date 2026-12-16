import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isTicketOpen,
  mapSupportError,
  SUPPORT_LIMITS,
  validateNewTicketInput,
  validateTicketReply,
} from '../rules';

describe('mobile support tickets domain', () => {
  it('validates new ticket inputs and scopes linked references by category', () => {
    const valid = validateNewTicketInput({
      category: 'payment',
      subject: '  InstaPay receipt review  ',
      body: '  Uploaded receipt 2 hours ago  ',
      relatedPaymentOrderId: 'ord-1',
      relatedTournamentId: 'tour-ignored',
    });
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.value.subject, 'InstaPay receipt review');
      assert.equal(valid.value.relatedPaymentOrderId, 'ord-1');
      assert.equal(valid.value.relatedTournamentId, null);
    }

    assert.deepEqual(
      validateNewTicketInput({ category: 'bug', subject: 'hi', body: 'details' }),
      { ok: false, error: 'bad_subject' },
    );
    assert.deepEqual(
      validateNewTicketInput({ category: 'bug', subject: 'Crash on start', body: '   ' }),
      { ok: false, error: 'bad_body' },
    );
    assert.deepEqual(
      validateNewTicketInput({ category: 'invalid', subject: 'Valid subject', body: 'Valid body' }),
      { ok: false, error: 'bad_category' },
    );
  });

  it('validates replies, open statuses and error codes', () => {
    assert.deepEqual(validateTicketReply('   '), { ok: false, error: 'bad_body' });
    assert.deepEqual(validateTicketReply('x'.repeat(SUPPORT_LIMITS.bodyMax + 1)), { ok: false, error: 'bad_body' });
    assert.deepEqual(validateTicketReply('  Thanks!  '), { ok: true, body: 'Thanks!' });

    assert.equal(isTicketOpen('open'), true);
    assert.equal(isTicketOpen('awaiting_user'), true);
    assert.equal(isTicketOpen('resolved'), false);
    assert.equal(isTicketOpen('closed'), false);

    assert.equal(mapSupportError({ message: 'open ticket limit reached (5)' }), 'open_limit_reached');
    assert.equal(mapSupportError({ message: 'ticket is closed' }), 'ticket_closed');
    assert.equal(mapSupportError({ message: 'payment order not found' }), 'payment_not_found');
  });
});
