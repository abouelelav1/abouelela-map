import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildExpoMessages,
  chunkArray,
  isValidExpoPushToken,
  tournamentBracketReadyPayload,
  validateBroadcastInput,
} from './notifications';

describe('admin notifications domain', () => {
  it('validates Expo push tokens and deduplicates messages by locale', () => {
    assert.equal(isValidExpoPushToken('ExponentPushToken[abc123_XYZ-9]'), true);
    assert.equal(isValidExpoPushToken('ExpoPushToken[token_42]'), true);
    assert.equal(isValidExpoPushToken('not-a-token'), false);

    const payload = tournamentBracketReadyPayload('t-1', 'كأس موبا', 'MOBA Cup');
    const msgs = buildExpoMessages(
      [
        { token: 'ExponentPushToken[user_ar_1]', locale: 'ar' },
        { token: 'ExponentPushToken[user_ar_1]', locale: 'ar' },
        { token: 'ExpoPushToken[user_en_2]', locale: 'en' },
        { token: 'invalid-token', locale: 'en' },
      ],
      payload,
    );
    assert.equal(msgs.length, 2);
    assert.equal(msgs[0]?.title, 'جدول البطولة جاهز الآن!');
    assert.equal(msgs[1]?.title, 'Tournament Bracket is Live!');
    assert.equal(msgs[0]?.data.route, '/tournaments/t-1');
  });

  it('chunks large batches accurately', () => {
    assert.equal(chunkArray(Array.from({ length: 205 }, (_, i) => i), 100).length, 3);
  });

  it('validates broadcast form inputs safely', () => {
    const ok = validateBroadcastInput({
      audience: 'verified',
      titleAr: 'بطولة جديدة فتحت!',
      titleEn: 'New Tournament Open!',
      bodyAr: 'سجل فريقك الآن في بطولة الأسبوع.',
      bodyEn: 'Register your squad now for the weekly cup.',
      route: '/tournaments',
    });
    assert.equal(ok.ok, true);
    assert.deepEqual(
      validateBroadcastInput({
        audience: 'everyone',
        titleAr: 'اختبار',
        titleEn: 'Test',
        bodyAr: 'رسالة تجريبية',
        bodyEn: 'Test body message',
      }),
      { ok: false, error: 'bad_audience' },
    );
    assert.deepEqual(
      validateBroadcastInput({
        audience: 'self',
        titleAr: 'اختبار',
        titleEn: 'Test',
        bodyAr: 'رسالة تجريبية',
        bodyEn: 'Test body message',
        route: 'https://evil.example',
      }),
      { ok: false, error: 'bad_route' },
    );
  });
});
