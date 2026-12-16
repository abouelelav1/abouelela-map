import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  countUnreadNotifications,
  isValidExpoPushToken,
  sanitizeNotificationRoute,
} from '../rules';

describe('mobile notifications domain', () => {
  it('validates Expo push tokens accurately', () => {
    assert.equal(isValidExpoPushToken('ExponentPushToken[moba_pro_123]'), true);
    assert.equal(isValidExpoPushToken('ExpoPushToken[abc-DEF_9]'), true);
    assert.equal(isValidExpoPushToken('bad_token'), false);
  });

  it('sanitizes notification deep links strictly to safe internal app routes', () => {
    assert.equal(sanitizeNotificationRoute('/tournaments/abc-123'), '/tournaments/abc-123');
    assert.equal(sanitizeNotificationRoute('/account/verify'), '/account/verify');
    assert.equal(sanitizeNotificationRoute('/support/tick_99'), '/support/tick_99');
    assert.equal(sanitizeNotificationRoute('https://evil.example/phish'), null);
    assert.equal(sanitizeNotificationRoute('/tournaments/../admin'), null);
  });

  it('counts unread notifications accurately', () => {
    assert.equal(
      countUnreadNotifications([
        { readAt: null },
        { readAt: '2026-12-16T12:00:00Z' },
        { readAt: null },
      ]),
      2,
    );
  });
});
