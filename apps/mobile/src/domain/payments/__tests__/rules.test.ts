import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canUploadReceipt,
  paymentReceiptPath,
  validateOrderAmount,
} from '../rules';

describe('mobile payments domain rules', () => {
  it('builds private storage paths scoped to userId', () => {
    const uid = '13dafbaa-42e0-4cff-bfc1-3c0f62ba6644';
    const path = paymentReceiptPath(uid, 'ord-123', 'image/png', new Date('2026-12-16T19:00:00Z'));
    assert.equal(path.startsWith(`${uid}/`), true);
    assert.equal(path.endsWith('.png'), true);
  });

  it('validates receipt upload eligibility and order amounts', () => {
    assert.equal(canUploadReceipt('awaiting_receipt'), true);
    assert.equal(canUploadReceipt('rejected'), true);
    assert.equal(canUploadReceipt('completed'), false);
    assert.equal(canUploadReceipt('pending'), false);

    assert.equal(validateOrderAmount(150), true);
    assert.equal(validateOrderAmount(0), false);
    assert.equal(validateOrderAmount(-10), false);
    assert.equal(validateOrderAmount(999999), false);
  });
});
