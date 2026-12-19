import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cooldownFromMessage, isCompleteOtp, normalizeOtp, resendSecondsLeft } from '../otp';

describe('sign-up OTP', () => {
  it('normalises pasted and Arabic-Indic codes', () => {
    assert.equal(normalizeOtp(' ١٢٣ ٤٥٦ '), '123456');
    assert.equal(normalizeOtp('12-34-56'), '123456');
    assert.equal(normalizeOtp('12345678901234'), '1234567890');
  });

  it('knows when a code is complete', () => {
    assert.equal(isCompleteOtp('12345'), false);
    assert.equal(isCompleteOtp('123456'), true);
    assert.equal(isCompleteOtp('12345678', 8), true);
    assert.equal(isCompleteOtp('1234567', 8), false);
  });

  it('counts down the resend cooldown', () => {
    assert.equal(resendSecondsLeft(null, 1000), 0);
    assert.equal(resendSecondsLeft(0, 1_000), 59);
    assert.equal(resendSecondsLeft(0, 60_000), 0);
  });

  it('reads the server wait time from a rate-limit message', () => {
    assert.equal(cooldownFromMessage('For security purposes, you can only request this after 37 seconds.'), 37);
    assert.equal(cooldownFromMessage('Something else'), null);
  });
});
