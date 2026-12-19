import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseStatusFilter, PAYMENT_STATUSES, summarizeOrders } from './payments';

describe('Google Play orders domain', () => {
  it('parses the status filter safely', () => {
    assert.equal(parseStatusFilter(undefined), 'all');
    assert.equal(parseStatusFilter('all'), 'all');
    assert.equal(parseStatusFilter('completed'), 'completed');
    assert.equal(parseStatusFilter('refunded'), 'refunded');
    assert.equal(parseStatusFilter('awaiting_receipt'), 'all');
  });

  it('has no web-checkout statuses', () => {
    assert.ok(!(PAYMENT_STATUSES as readonly string[]).includes('awaiting_receipt'));
  });

  it('summarises completed revenue only', () => {
    assert.deepEqual(
      summarizeOrders([
        { status: 'completed', amountEgp: 79 },
        { status: 'completed', amountEgp: 29.5 },
        { status: 'rejected', amountEgp: 99 },
      ]),
      { orders: 3, completed: 2, revenueEgp: 108.5 },
    );
  });
});
