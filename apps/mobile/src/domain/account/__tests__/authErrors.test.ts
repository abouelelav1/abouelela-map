import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AuthFailure, toAuthFailure } from '../authErrors';

describe('auth error mapping', () => {
  it('maps Supabase codes and messages to stable codes', () => {
    assert.equal(toAuthFailure({ code: 'invalid_credentials', message: 'Invalid login credentials' }).code, 'invalid_credentials');
    assert.equal(toAuthFailure({ message: 'User already registered' }).code, 'email_taken');
    assert.equal(toAuthFailure({ code: 'weak_password' }).code, 'weak_password');
    assert.equal(toAuthFailure({ message: 'Email not confirmed' }).code, 'email_not_confirmed');
    assert.equal(toAuthFailure({ status: 429, message: 'x' }).code, 'rate_limited');
    assert.equal(toAuthFailure(new TypeError('Failed to fetch')).code, 'network');
    assert.equal(toAuthFailure(null).code, 'unknown');
    assert.equal(toAuthFailure({ status: 500, code: 'unexpected_failure', message: 'Error sending confirmation email' }).code, 'email_send_failed');
  });

  it('maps password-recovery errors precisely', () => {
    assert.equal(toAuthFailure({ code: 'otp_expired', message: 'Email link is invalid or has expired' }).code, 'reset_link_expired');
    assert.equal(toAuthFailure({ message: 'Email link is invalid or has expired' }).code, 'reset_link_expired');
    assert.equal(toAuthFailure({ code: 'same_password', message: 'New password should be different from the old password.' }).code, 'same_password');
    // A generic "expired" (e.g. an expired session JWT) is not a reset-link problem.
    assert.equal(toAuthFailure({ message: 'invalid JWT: token is expired' }).code, 'unknown');
  });

  it('keeps AuthFailure instances as-is', () => {
    const failure = new AuthFailure('unavailable');
    assert.equal(toAuthFailure(failure), failure);
  });
});
