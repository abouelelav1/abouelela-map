import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  countUnreadNotifications,
  isValidExpoPushToken,
  routeFromPushData,
  sanitizeNotificationRoute,
  shouldRegisterPush,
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
    assert.equal(sanitizeNotificationRoute('/player/10001'), '/player/10001');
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

  it('reads push routes safely and registers once per account', () => {
    assert.equal(routeFromPushData({ route: '/achievements' }), '/achievements');
    assert.equal(routeFromPushData({ route: 'https://evil.example' }), null);
    assert.equal(routeFromPushData({ route: 42 }), null);
    // A gift always leads somewhere, also when an older server sent an address that is not a screen.
    assert.equal(routeFromPushData({ kind: 'gift', route: '/account' }), '/profile');
    assert.equal(routeFromPushData({ kind: 'gift', route: '' }), '/profile');
    assert.equal(routeFromPushData({ kind: 'announcement' }), null);
    assert.equal(routeFromPushData(null), null);
    assert.equal(shouldRegisterPush({ isDevice: true, userId: 'u1', registeredFor: null }), true);
    assert.equal(shouldRegisterPush({ isDevice: true, userId: 'u1', registeredFor: 'u1' }), false);
    assert.equal(shouldRegisterPush({ isDevice: false, userId: 'u1', registeredFor: null }), false);
    assert.equal(shouldRegisterPush({ isDevice: true, userId: null, registeredFor: null }), false);
  });
});
