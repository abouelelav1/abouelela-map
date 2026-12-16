import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getCaptainSide,
  groupMatchesByRound,
  mapTournamentError,
  matchEvidencePath,
  roundLabel,
  validateBestOfScore,
  type TournamentMatchItem,
} from '../rules';

describe('mobile tournaments domain rules', () => {
  it('validates best-of scores strictly', () => {
    assert.equal(validateBestOfScore(1, 'a', 1, 0), true);
    assert.equal(validateBestOfScore(1, 'a', 2, 0), false);
    assert.equal(validateBestOfScore(3, 'b', 1, 2), true);
    assert.equal(validateBestOfScore(3, 'a', 2, 2), false);
    assert.equal(validateBestOfScore(5, 'a', 3, 2), true);
    assert.equal(validateBestOfScore(7, 'b', 3, 4), true);
  });

  it('generates storage paths matching migration 010 regex', () => {
    const uid = '13dafbaa-42e0-4cff-bfc1-3c0f62ba6644';
    const path = matchEvidencePath(uid, 'image/webp', new Date('2026-12-16T18:00:00Z'), 'ab12cd');
    assert.match(path, new RegExp(`^${uid}/[A-Za-z0-9._-]+$`));
    assert.equal(path.endsWith('.webp'), true);
  });

  it('maps Supabase RPC errors into actionable codes', () => {
    assert.equal(mapTournamentError({ message: 'active seasonal verification required' }), 'verification_required');
    assert.equal(mapTournamentError({ message: '2 roster player(s) need an active seasonal verification' }), 'roster_unverified');
    assert.equal(mapTournamentError({ message: 'tournament is full' }), 'tournament_full');
    assert.equal(mapTournamentError({ message: 'registration is closed' }), 'registration_closed');
    assert.equal(mapTournamentError({ message: 'score does not match a best-of-3 win' }), 'invalid_score');
  });

  it('groups and sorts bracket rounds cleanly', () => {
    const base: Omit<TournamentMatchItem, 'id' | 'round' | 'position'> = {
      tournamentId: 't1',
      participantA: 'r1',
      participantB: 'r2',
      winnerId: null,
      scoreA: null,
      scoreB: null,
      status: 'ready',
      isBye: false,
      scheduledAt: null,
      reportedByRegistration: null,
      evidencePath: null,
    };
    const grouped = groupMatchesByRound([
      { ...base, id: 'm3', round: 2, position: 0 },
      { ...base, id: 'm2', round: 1, position: 1 },
      { ...base, id: 'm1', round: 1, position: 0 },
    ]);
    assert.equal(grouped.length, 2);
    assert.equal(grouped[0]?.round, 1);
    assert.equal(grouped[0]?.matches[0]?.id, 'm1');
    assert.equal(grouped[0]?.matches[1]?.id, 'm2');
    assert.equal(roundLabel(2, 2, true), 'النهائي');
    assert.equal(roundLabel(1, 2, false), 'Semi-Finals');
    assert.equal(getCaptainSide({ participantA: 'r1', participantB: 'r2' }, 'r2'), 'b');
  });
});

