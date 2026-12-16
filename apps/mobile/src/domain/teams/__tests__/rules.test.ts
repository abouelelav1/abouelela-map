import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  countVerifiedMainPlayers,
  mapTeamError,
  normalizeInviteCode,
  validateCreateTeamInput,
} from '../rules';

describe('teams domain rules', () => {
  it('validates team name, tag and optional description', () => {
    assert.deepEqual(validateCreateTeamInput({ name: '  Cairo Kings  ', tag: ' cks ', description: '  Mythic squad ' }), {
      ok: true,
      value: { name: 'Cairo Kings', tag: 'CKS', description: 'Mythic squad' },
    });
    assert.deepEqual(validateCreateTeamInput({ name: 'ab', tag: 'CKS' }), { ok: false, error: 'bad_name' });
    assert.deepEqual(validateCreateTeamInput({ name: 'Cairo Kings', tag: 'TOOLONG' }), { ok: false, error: 'bad_tag' });
    assert.deepEqual(validateCreateTeamInput({ name: 'Cairo Kings', tag: 'A!' }), { ok: false, error: 'bad_tag' });
  });

  it('normalizes 10-character invite codes safely', () => {
    assert.deepEqual(normalizeInviteCode(' ab12-cd34 56 '), { ok: true, code: 'AB12CD3456' });
    assert.deepEqual(normalizeInviteCode('short'), { ok: false, error: 'bad_invite_code' });
  });

  it('counts only verified main players for 5v5 readiness', () => {
    const count = countVerifiedMainPlayers([
      { memberRole: 'captain', isVerified: true },
      { memberRole: 'member', isVerified: true },
      { memberRole: 'member', isVerified: false },
      { memberRole: 'substitute', isVerified: true },
    ]);
    assert.equal(count, 2);
  });

  it('maps database RPC errors cleanly', () => {
    assert.equal(mapTeamError({ message: 'active seasonal verification required' }), 'verification_required');
    assert.equal(mapTeamError({ message: 'invalid invite code' }), 'invalid_invite');
    assert.equal(mapTeamError({ message: 'roster is locked by an active tournament' }), 'roster_locked');
    assert.equal(mapTeamError({ message: 'duplicate key value violates unique constraint', code: '23505' }), 'name_or_tag_taken');
  });
});
