import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  cosmeticGiftPayload,
  cosmeticGiftsPayload,
  parseGiftIds,
  isIdempotencyKey,
  normalizeQuery,
  pageCount,
  parseFilter,
  parsePage,
  suspensionPayload,
  userActionError,
  validateProfileEdit,
  validateReason,
  validateSuspension,
  validateWalletAdjust,
  walletGiftPayload,
} from './users';

describe('admin users domain', () => {
  it('parses filters, pages and search text safely', () => {
    assert.equal(parseFilter('suspended'), 'suspended');
    assert.equal(parseFilter('drop table'), 'all');
    assert.equal(parseFilter(undefined), 'all');
    assert.equal(parsePage('3'), 3);
    assert.equal(parsePage('-1'), 1);
    assert.equal(parsePage('abc'), 1);
    assert.equal(pageCount(0), 1);
    assert.equal(pageCount(51), 3);
    assert.equal(normalizeQuery('  10001  '), '10001');
    assert.equal(normalizeQuery('x'.repeat(150)).length, 100);
  });

  it('requires a real reason', () => {
    assert.equal(validateReason('  ').ok, false);
    assert.equal(validateReason('ok').ok, false);
    assert.deepEqual(validateReason(' Tournament bonus '), { ok: true, data: 'Tournament bonus' });
    assert.equal(validateReason('x'.repeat(201)).ok, false);
  });

  it('turns a deduction into negative amounts', () => {
    assert.deepEqual(validateWalletAdjust({ direction: 'add', coins: '500', xp: '', reason: 'Event gift' }), {
      ok: true,
      data: { coins: 500, xp: 0, reason: 'Event gift' },
    });
    assert.deepEqual(validateWalletAdjust({ direction: 'deduct', coins: '200', xp: '50', reason: 'Correction' }), {
      ok: true,
      data: { coins: -200, xp: -50, reason: 'Correction' },
    });
  });

  it('refuses empty, negative, fractional or huge amounts', () => {
    for (const coins of ['', '0', '-5', '1.5', '100001', 'abc']) {
      const r = validateWalletAdjust({ direction: 'add', coins, xp: '0', reason: 'Event gift' });
      assert.equal(r.ok, false, coins);
      if (!r.ok) assert.equal(r.error, 'bad_amount');
    }
    const noReason = validateWalletAdjust({ direction: 'add', coins: '10', xp: '0', reason: '' });
    assert.equal(!noReason.ok && noReason.error, 'bad_reason');
  });

  it('validates suspensions (empty days = until lifted)', () => {
    assert.deepEqual(validateSuspension({ suspend: 'true', days: '7', reason: 'Cheating' }), {
      ok: true,
      data: { suspend: true, days: 7, reason: 'Cheating' },
    });
    assert.deepEqual(validateSuspension({ suspend: 'true', days: '', reason: 'Cheating' }), {
      ok: true,
      data: { suspend: true, days: null, reason: 'Cheating' },
    });
    assert.deepEqual(validateSuspension({ suspend: 'false', days: '999999', reason: 'Appeal ok' }), {
      ok: true,
      data: { suspend: false, days: null, reason: 'Appeal ok' },
    });
    const tooLong = validateSuspension({ suspend: 'true', days: '4000', reason: 'Cheating' });
    assert.equal(!tooLong.ok && tooLong.error, 'bad_days');
  });

  it('validates profile edits', () => {
    assert.deepEqual(validateProfileEdit({ displayName: ' Ahmed ', countryCode: 'sa', clearAvatar: 'on', reason: 'Bad avatar' }), {
      ok: true,
      data: { displayName: 'Ahmed', countryCode: 'SA', clearAvatar: true, reason: 'Bad avatar' },
    });
    const name = validateProfileEdit({ displayName: 'A', countryCode: 'EG', clearAvatar: null, reason: 'Rename' });
    assert.equal(!name.ok && name.error, 'bad_name');
    const country = validateProfileEdit({ displayName: 'Ahmed', countryCode: 'EGY', clearAvatar: null, reason: 'Rename' });
    assert.equal(!country.ok && country.error, 'bad_country');
  });

  it('checks idempotency keys', () => {
    assert.equal(isIdempotencyKey('k_2026-12-19_abcd'), true);
    assert.equal(isIdempotencyKey('short'), false);
    assert.equal(isIdempotencyKey('has space here'), false);
  });

  it('maps database errors to stable codes', () => {
    assert.equal(userActionError({ code: '23514', hint: 'paid_item', message: 'paid items…' }), 'paid_item');
    assert.equal(userActionError({ code: '23514', message: 'insufficient coins' }), 'insufficient');
    assert.equal(userActionError({ code: '42501', message: 'not allowed' }), 'forbidden');
    assert.equal(userActionError({ code: 'P0002', message: 'user not found' }), 'not_found');
    assert.equal(userActionError({ message: 'fetch failed' }), 'network');
    assert.equal(userActionError(null), 'unknown');
  });

  it('reads several gifts, each once', () => {
    const a = '11111111-1111-4111-8111-111111111111';
    const b = '22222222-2222-4222-8222-222222222222';
    assert.deepEqual(parseGiftIds([a, b, a]), [a, b]);
    for (const bad of [[], ['x'], [a, null], Array.from({ length: 101 }, (_, i) => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`)]) assert.equal(parseGiftIds(bad), null);
  });

  it('sends one message for several gifts', () => {
    const item = (n: number) => ({ name_ar: `هدية${n}`, name_en: `Gift${n}` });
    assert.equal(cosmeticGiftsPayload([]), null);
    assert.deepEqual(cosmeticGiftsPayload([item(1)]), cosmeticGiftPayload('هدية1', 'Gift1'));
    const five = cosmeticGiftsPayload([1, 2, 3, 4, 5].map(item));
    assert.match(five?.title.en ?? '', /5 gifts/);
    assert.match(five?.body.ar ?? '', /هدية1، هدية2، هدية3 و2 كمان/);
  });

  it('announces gifts but not deductions', () => {
    assert.equal(walletGiftPayload(-100, 0), null);
    const p = walletGiftPayload(500, 100);
    assert.equal(p?.kind, 'gift');
    assert.match(p?.body.ar ?? '', /500 Coins و 100 XP/);
    assert.equal(cosmeticGiftPayload('إطار ذهبي', 'Gold Frame').route, '/cosmetics');
    assert.equal(suspensionPayload(true, 7).kind, 'account_notice');
    assert.match(suspensionPayload(true, null).body.en, /until the team reviews/);
    assert.equal(suspensionPayload(false, null).route, '/account');
  });
});
