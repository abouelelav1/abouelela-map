import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { seasonKey, summarizeVerifications, type PlayerVerificationRecord } from '@/services/verification/seasonal';

import { createBatcher, parseMarks } from '../marks';

const now = Date.parse('2027-01-10T12:00:00Z');
const record = (status: PlayerVerificationRecord['status'], verifiedAt: string | null, reviewerNotes: string | null = null): PlayerVerificationRecord => ({
  mlbbPlayerId: '1', mlbbServerId: '2', totalMatches: 1, preferredRoles: [], favoriteHeroIds: [], screenshotUrl: 'u/a.png', status, verifiedAt, expiresAt: status === 'approved' ? '2099-12-31T00:00:00Z' : null, reviewerNotes, updatedAt: '2027-01-01T00:00:00Z',
});

describe('the checks of an account', () => {
  it('reads what the server sends and nothing else', () => {
    assert.deepEqual([...parseMarks([{ player_number: 1, mark: 'season' }, { player_number: 2, mark: 'gold' }])], [[1, 'season']]);
    assert.equal(parseMarks(null).size, 0);
  });
  it('asks once for a whole list', async () => {
    const calls: number[][] = [];
    const ask = createBatcher(async (keys) => {
      calls.push(keys);
      return new Map(keys.filter((k) => k < 3).map((k) => [k, `m${k}`]));
    }, 1, 2);
    assert.deepEqual(await Promise.all([1, 2, 1, 3].map(ask)), ['m1', 'm2', 'm1', null]);
    assert.deepEqual(calls, [[1, 2], [3]]);
  });
  it('passes an error on to everyone who asked', async () => {
    const ask = createBatcher(async () => Promise.reject(new Error('x')), 1);
    await assert.rejects(ask(1));
  });
});

describe('the season', () => {
  it('changes with the quarter in Cairo', () => {
    assert.equal(seasonKey('2026-12-31T21:59:00Z'), '2026-Q4');
    assert.equal(seasonKey('2026-12-31T22:00:00Z'), '2027-Q1');
  });
  it('is done only when verified in it, and the account stays verified after it', () => {
    const old = summarizeVerifications([record('approved', '2026-12-21T10:00:00Z')], now);
    assert.deepEqual([old.effectiveStatus, old.season.done, old.season.request], ['approved', false, 'none']);
    assert.equal(summarizeVerifications([record('approved', '2027-01-02T10:00:00Z')], now).season.done, true);
  });
  it('keeps the verification while a renewal waits or after it was refused', () => {
    const base = record('approved', '2026-12-21T10:00:00Z');
    const waits = summarizeVerifications([record('pending', null), base], now);
    assert.deepEqual([waits.effectiveStatus, waits.season.request], ['approved', 'pending']);
    const refused = summarizeVerifications([record('rejected', null, 'blurry'), base], now);
    assert.deepEqual([refused.effectiveStatus, refused.season.request, refused.season.notes], ['approved', 'rejected', 'blurry']);
  });
  it('without an approval says what the newest request says', () => {
    assert.equal(summarizeVerifications([record('rejected', null), record('pending', null)], now).effectiveStatus, 'rejected');
    assert.equal(summarizeVerifications([], now).effectiveStatus, 'unverified');
  });
});
