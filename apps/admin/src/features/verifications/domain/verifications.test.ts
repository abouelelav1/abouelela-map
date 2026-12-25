import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  findAccountClashes,
  isStoragePath,
  parseVerificationFilters,
  toVerificationItem,
  validateRejectReason,
  type VerificationRow,
} from './verifications';

const now = Date.parse('2026-12-15T12:00:00Z');
const day = 86_400_000;
const uid = '7f1c2a3b-0000-4000-8000-000000000001';
const row = (over: Partial<VerificationRow> = {}): VerificationRow => ({
  id: 'v1',
  user_id: uid,
  mlbb_player_id: '123456789',
  mlbb_server_id: '2001',
  total_matches: 2450,
  preferred_roles: ['mage'],
  favorite_hero_ids: ['layla'],
  screenshot_url: `${uid}/20261215T100000Z-abc123.jpg`,
  season_label: 'Season',
  status: 'pending',
  reviewer_notes: null,
  reviewed_by: null,
  reviewed_at: null,
  verified_at: null,
  expires_at: null,
  created_at: '2026-12-15T10:00:00Z',
  ...over,
});

describe('verification review', () => {
  it('parses filters safely', () => {
    assert.deepEqual(parseVerificationFilters({}), { tab: 'pending', page: 1, q: '' });
    assert.deepEqual(parseVerificationFilters({ tab: 'approved', page: '3', q: ' 1234-56 ' }), { tab: 'approved', page: 3, q: '123456' });
    assert.deepEqual(parseVerificationFilters({ tab: 'hacked', page: '-2', q: "1' or 1=1" }), { tab: 'pending', page: 1, q: '111' });
  });

  it('computes days left and treats a passed expiry as expired', () => {
    const active = toVerificationItem(row({ status: 'approved', verified_at: '2026-12-10T12:00:00Z', expires_at: new Date(now + 5 * day).toISOString() }), now);
    assert.equal(active.effectiveStatus, 'approved');
    assert.equal(active.daysLeft, 5);
    const over = toVerificationItem(row({ status: 'approved', expires_at: new Date(now - 1000).toISOString() }), now);
    assert.equal(over.effectiveStatus, 'expired');
    assert.equal(over.daysLeft, null);
    assert.equal(toVerificationItem(row(), now).daysLeft, null);
    const once = toVerificationItem(row({ status: 'approved', expires_at: '2099-12-31T00:00:00Z' }), now);
    assert.deepEqual([once.effectiveStatus, once.daysLeft], ['approved', null]);
    assert.deepEqual(toVerificationItem(row({ screenshot_rank_url: `${uid}/r.jpg` }), now).shots.map((s) => s.path !== null), [true, true, false]);
  });

  it('accepts only own bucket paths as screenshots', () => {
    assert.ok(isStoragePath(`${uid}/shot.jpg`, uid));
    assert.equal(isStoragePath('https://evil.example/x.jpg', uid), false);
    assert.equal(isStoragePath(`00000000-0000-4000-8000-000000000999/shot.jpg`, uid), false);
    assert.equal(isStoragePath(`${uid}/../other/shot.jpg`, uid), false);
  });

  it('requires a readable rejection reason', () => {
    assert.deepEqual(validateRejectReason('  '), { ok: false, error: 'reason_required' });
    assert.deepEqual(validateRejectReason('bad'), { ok: false, error: 'reason_too_short' });
    assert.deepEqual(validateRejectReason('x'.repeat(301)), { ok: false, error: 'reason_too_long' });
    assert.deepEqual(validateRejectReason('  Screenshot is cropped  '), { ok: true, reason: 'Screenshot is cropped' });
  });

  it('flags pending requests for an MLBB account verified by someone else', () => {
    const pending = [toVerificationItem(row({ id: 'p1', user_id: 'b' }), now), toVerificationItem(row({ id: 'p2', user_id: 'c', mlbb_player_id: '999999' }), now)];
    const active = [toVerificationItem(row({ id: 'a1', user_id: 'a', status: 'approved', expires_at: new Date(now + day).toISOString() }), now)];
    assert.deepEqual([...findAccountClashes(pending, active)], ['p1']);
    // The owner renewing their own account is not a clash.
    assert.equal(findAccountClashes([toVerificationItem(row({ id: 'p3', user_id: 'a' }), now)], active).size, 0);
    // An expired approval no longer blocks.
    const expired = [toVerificationItem(row({ id: 'a2', user_id: 'a', status: 'approved', expires_at: new Date(now - day).toISOString() }), now)];
    assert.equal(findAccountClashes(pending, expired).size, 0);
  });
});
