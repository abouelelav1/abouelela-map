import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { evaluateSeasonalVerification, type PlayerVerificationRecord } from '@/services/verification/seasonal';

import {
  mapVerificationError,
  screenshotMimeOf,
  validateVerificationForm,
  verificationScreenshotPath,
  VERIFICATION_LIMITS,
  type VerificationFormValues,
} from '../verificationForm';

const shot = { uri: 'file:///data/user/0/cache/ImagePicker/abc.jpg', mimeType: 'image/jpeg', fileSize: 900_000 };
const values = (over: Partial<VerificationFormValues> = {}): VerificationFormValues => ({
  mlbbPlayerId: '123456789',
  mlbbServerId: '2001',
  totalMatches: '2450',
  roles: ['mage', 'roam'],
  heroIds: ['layla', 'tigreal'],
  shots: { profile: shot, rank: { ...shot, uri: 'file:///b.jpg' }, heroes: { ...shot, uri: 'file:///c.jpg' } },
  ...over,
});

describe('verification form', () => {
  it('accepts a complete form and normalises Arabic-Indic digits', () => {
    const r = validateVerificationForm(values({ mlbbPlayerId: '١٢٣٤ ٥٦٧٨٩', mlbbServerId: '٢٠٠١', totalMatches: '٢٤٥٠' }));
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.mlbbPlayerId, '123456789');
    assert.equal(r.value.mlbbServerId, '2001');
    assert.equal(r.value.totalMatches, 2450);
    assert.equal(r.value.shots.profile.mimeType, 'image/jpeg');
  });

  it('reports every problem with a stable code', () => {
    const r = validateVerificationForm(
      values({ mlbbPlayerId: '12', mlbbServerId: '', totalMatches: '999999', roles: ['a', 'b', 'c', 'd'], heroIds: ['1', '2', '3', '4', '5', '6'], shots: { profile: null, rank: null, heroes: null } }),
    );
    assert.equal(r.ok, false);
    if (r.ok) return;
    assert.deepEqual(r.errors, {
      mlbbPlayerId: 'invalid_player_id',
      mlbbServerId: 'required',
      totalMatches: 'invalid_matches',
      roles: 'too_many_roles',
      heroIds: 'too_many_heroes',
      profile: 'screenshot_required',
      rank: 'screenshot_required',
      heroes: 'screenshot_required',
    });
  });

  it('checks screenshot type and size like the private bucket does', () => {
    const big = validateVerificationForm(values({ shots: { ...values().shots, rank: { ...shot, uri: 'file:///b.jpg', fileSize: VERIFICATION_LIMITS.maxScreenshotBytes + 1 } } }));
    assert.equal(!big.ok && big.errors.rank, 'screenshot_too_large');
    const gif = validateVerificationForm(values({ shots: { ...values().shots, heroes: { uri: 'file:///x.gif', mimeType: 'image/gif', fileSize: 10 } } }));
    assert.equal(!gif.ok && gif.errors.heroes, 'screenshot_type');
    const twice = validateVerificationForm(values({ shots: { profile: shot, rank: shot, heroes: { ...shot, uri: 'file:///c.jpg' } } }));
    assert.equal(!twice.ok && twice.errors.rank, 'screenshot_repeated');
    assert.equal(screenshotMimeOf(undefined, 'file:///x/IMG_1.PNG'), 'image/png');
    assert.equal(screenshotMimeOf('image/jpg', 'content://media/1'), 'image/jpeg');
    assert.equal(screenshotMimeOf(null, 'content://media/1'), null);
  });

  it('builds a storage path the bucket policy and database guard accept', () => {
    const uid = '7f1c2a3b-0000-4000-8000-000000000001';
    const path = verificationScreenshotPath(uid, 'image/webp', new Date('2026-12-15T10:20:30.456Z'), 0.5);
    assert.match(path, new RegExp(`^${uid}/[A-Za-z0-9._-]+$`));
    assert.equal(path.split('/')[0], uid);
    assert.match(path, /^.+\/20261215T102030Z-[0-9a-z]{6}\.webp$/);
  });

  it('maps server errors without leaking raw text', () => {
    assert.equal(mapVerificationError({ code: '23505', message: 'duplicate key value violates unique constraint "player_verifications_one_pending_idx"' }), 'pending_exists');
    assert.equal(mapVerificationError({ message: 'this MLBB account is already verified by another player' }), 'account_taken');
    assert.equal(mapVerificationError({ message: 'TypeError: Network request failed' }), 'offline');
    assert.equal(mapVerificationError({ code: '23514', message: 'screenshot must be uploaded' }), 'rejected_by_server');
    assert.equal(mapVerificationError({ statusCode: '413', message: 'Payload too large' }), 'upload_failed');
    assert.equal(mapVerificationError(null), 'unknown');
  });
});

describe('evaluateSeasonalVerification', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const day = 86_400_000;
  const approved = (expiresInMs: number): PlayerVerificationRecord => ({
    mlbbPlayerId: '123456789',
    mlbbServerId: '2001',
    totalMatches: 2000,
    preferredRoles: [],
    favoriteHeroIds: [],
    screenshotUrl: 'uid/x.jpg',
    status: 'approved',
    verifiedAt: new Date(now + expiresInMs - 90 * day).toISOString(),
    expiresAt: new Date(now + expiresInMs).toISOString(),
    updatedAt: new Date(now).toISOString(),
  });

  it('is for good once the server says so', () => {
    const once = evaluateSeasonalVerification({ ...approved(0), expiresAt: '2099-12-31T00:00:00+00:00' }, now);
    assert.deepEqual([once.effectiveStatus, once.permanent, once.needsSeasonalRenewal], ['approved', true, false]);
    assert.equal(evaluateSeasonalVerification(approved(90 * day), now).permanent, false);
  });

  it('is active with the days left inside the 90-day window', () => {
    const fresh = evaluateSeasonalVerification(approved(90 * day), now);
    assert.equal(fresh.effectiveStatus, 'approved');
    assert.equal(fresh.daysRemaining, 90);
    assert.equal(fresh.needsSeasonalRenewal, false);
  });

  it('asks for renewal in the last days and expires after 90 days', () => {
    assert.equal(evaluateSeasonalVerification(approved(7 * day), now).needsSeasonalRenewal, true);
    const last = evaluateSeasonalVerification(approved(1000), now);
    assert.equal(last.effectiveStatus, 'approved');
    assert.equal(last.daysRemaining, 1);
    const over = evaluateSeasonalVerification(approved(-1000), now);
    assert.equal(over.effectiveStatus, 'expired');
    assert.equal(over.daysRemaining, 0);
    assert.equal(over.needsSeasonalRenewal, true);
  });

  it('passes pending / rejected through and handles no record', () => {
    assert.equal(evaluateSeasonalVerification(null, now).effectiveStatus, 'unverified');
    const pending = evaluateSeasonalVerification({ ...approved(0), status: 'pending', expiresAt: null }, now);
    assert.equal(pending.effectiveStatus, 'pending');
    assert.equal(pending.needsSeasonalRenewal, false);
    assert.equal(evaluateSeasonalVerification({ ...approved(0), status: 'rejected', expiresAt: null }, now).effectiveStatus, 'rejected');
  });
});
