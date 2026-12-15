import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseRecoveryLink, resendWait, validateNewPassword } from '../recovery';

describe('parseRecoveryLink', () => {
  it('reads implicit-flow tokens from the fragment', () => {
    assert.deepEqual(parseRecoveryLink('mobapro://auth/reset#access_token=aaa.bbb.ccc&expires_in=3600&refresh_token=r1&token_type=bearer&type=recovery'), {
      kind: 'tokens',
      accessToken: 'aaa.bbb.ccc',
      refreshToken: 'r1',
    });
  });

  it('reads a PKCE code from the query', () => {
    assert.deepEqual(parseRecoveryLink('mobapro://auth/reset?code=8f7d6c5b-4a3e'), { kind: 'code', code: '8f7d6c5b-4a3e' });
    assert.deepEqual(parseRecoveryLink('exp://192.168.1.5:8081/--/auth/reset?code=abcdef123'), { kind: 'code', code: 'abcdef123' });
  });

  it('recognises expired and invalid links', () => {
    assert.deepEqual(parseRecoveryLink('mobapro://auth/reset#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'), { kind: 'error', reason: 'expired' });
    assert.deepEqual(parseRecoveryLink('mobapro://auth/reset?error=server_error'), { kind: 'error', reason: 'invalid' });
    assert.deepEqual(parseRecoveryLink('mobapro://auth/reset#access_token=a&refresh_token=b&type=signup'), { kind: 'error', reason: 'invalid' });
  });

  it('ignores links without recovery data', () => {
    assert.deepEqual(parseRecoveryLink(null), { kind: 'none' });
    assert.deepEqual(parseRecoveryLink('mobapro://auth/reset'), { kind: 'none' });
    assert.deepEqual(parseRecoveryLink('mobapro://auth/reset?code=<script>'), { kind: 'none' });
  });
});

describe('new password', () => {
  it('applies the sign-up password rules and checks the confirmation', () => {
    assert.deepEqual(validateNewPassword({ password: 'abc', confirm: 'abc' }), { password: 'password_short' });
    assert.deepEqual(validateNewPassword({ password: 'longpassword1', confirm: 'longpassword2' }), { confirm: 'passwords_mismatch' });
    assert.deepEqual(validateNewPassword({ password: 'longpassword1', confirm: 'longpassword1' }), {});
  });

  it('waits 60 seconds between reset e-mails', () => {
    assert.equal(resendWait(null, 1000), 0);
    assert.equal(resendWait(0, 15_000), 45);
    assert.equal(resendWait(0, 61_000), 0);
  });
});
