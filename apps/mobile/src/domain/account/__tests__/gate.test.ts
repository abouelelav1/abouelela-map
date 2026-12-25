import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { gateOf, type GateInput } from '../gate';

const g = (over: Partial<GateInput>) => gateOf({ available: true, ready: true, signedIn: false, remembered: false, device: null, path: '/', ...over });

describe('account gate', () => {
  it('sends everyone without an account to the first screen, from any address', () => {
    for (const path of ['/', '/heroes', '/hero/miya', '/draft', '/authors', '/welcome/x']) assert.equal(g({ path }), 'welcome', path);
  });
  it('leaves sign-in, sign-up and the password reset open', () => {
    for (const path of ['/welcome', '/auth/login', '/auth/register', '/auth/forgot', '/auth/reset']) assert.equal(g({ path }), 'open', path);
  });
  it('shows nothing before the session is known', () => assert.equal(g({ ready: false }), 'wait'));
  it('keeps a known player in without a connection', () => assert.equal(g({ remembered: true }), 'open'));
  it('stops the third account of a phone, and only that', () => {
    assert.equal(g({ signedIn: true, device: 'full' }), 'device_full');
    assert.equal(g({ signedIn: true, device: 'ok' }), 'open');
    assert.equal(g({ signedIn: true, device: null }), 'open');
  });
  it('does not lock a build that has no accounts', () => assert.equal(g({ available: false }), 'open'));
});
