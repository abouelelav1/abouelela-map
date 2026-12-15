import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { COUNTRIES, COUNTRY_NAMES, toAsciiDigits, validateLogin, validatePassword, validateProfile, validateRegister, type ProfileForm } from '../validation';

const profile = (over: Partial<ProfileForm> = {}): ProfileForm => ({
  displayName: 'Abouelela',
  countryCode: 'EG',
  favoriteRoles: ['mage'],
  favoriteHeroIds: ['layla'],
  mlbbUserId: '',
  serverId: '',
  inGameName: '',
  ...over,
});

describe('account validation', () => {
  it('login needs a valid email and a password', () => {
    assert.deepEqual(validateLogin({ email: ' Player@Mail.COM ', password: 'x' }), {});
    assert.deepEqual(validateLogin({ email: 'nope', password: '' }), { email: 'email_invalid', password: 'password_short' });
  });

  it('register checks name, password strength and confirmation', () => {
    assert.deepEqual(validateRegister({ displayName: 'Mo', email: 'a@b.co', password: 'secret123', confirmPassword: 'secret123' }), {});
    const errors = validateRegister({ displayName: 'M', email: 'a@b.co', password: 'abcdefgh', confirmPassword: 'x' });
    assert.equal(errors.displayName, 'name_short');
    assert.equal(errors.password, 'password_weak');
    assert.equal(errors.confirmPassword, 'passwords_mismatch');
    assert.equal(validatePassword('كلمةسر١٢٣٤'), null, 'Arabic letters + Arabic digits are fine');
  });

  it('MLBB IDs: optional, both-or-none, Arabic digits accepted', () => {
    assert.deepEqual(validateProfile(profile()), {});
    assert.equal(toAsciiDigits('١٢٣ ٤٥٦٧٨'), '12345678');
    assert.deepEqual(validateProfile(profile({ mlbbUserId: '١٢٣٤٥٦٧٨٩', serverId: '٢٠٠١' })), {});
    assert.deepEqual(validateProfile(profile({ mlbbUserId: '123456789' })), { serverId: 'ids_together' });
    assert.deepEqual(validateProfile(profile({ mlbbUserId: '12a', serverId: '12' })), { mlbbUserId: 'mlbb_id_invalid', serverId: 'server_id_invalid' });
  });

  it('profile limits mirror the database', () => {
    const errors = validateProfile(profile({ countryCode: 'XX', favoriteRoles: ['mage', 'tank', 'support', 'fighter'], displayName: 'x'.repeat(33) }));
    assert.deepEqual(errors, { countryCode: 'country_invalid', favoriteRoles: 'too_many_roles', displayName: 'name_long' });
  });

  it('every country has Arabic + English names, Egypt first', () => {
    assert.equal(COUNTRIES[0], 'EG');
    for (const c of COUNTRIES) assert.ok(COUNTRY_NAMES[c].ar && COUNTRY_NAMES[c].en, c);
  });
});
