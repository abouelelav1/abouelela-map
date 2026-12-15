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
  });

  it('keeps AuthFailure instances as-is', () => {
    const failure = new AuthFailure('unavailable');
    assert.equal(toAuthFailure(failure), failure);
  });
});
