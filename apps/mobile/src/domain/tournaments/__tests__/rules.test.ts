import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_TOURNAMENT_FILTERS,
  filterTournaments,
  isFull,
  isRegistrationOpen,
  scheduleMatches,
  tournamentTimeline,
  getCaptainSide,
  groupMatchesByRound,
  mapTournamentError,
  matchStatusLabel,
  scoresForWinner,
  tournamentStatusLabel,
  matchEvidencePath,
  pickFeaturedTournament,
  roundLabel,
  seatsLeft,
  validateBestOfScore,
  type TournamentMatchItem,
  type TournamentSummary,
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

const NOW = Date.parse('2026-12-19T12:00:00Z');
const tour = (id: string, patch: Partial<TournamentSummary>): TournamentSummary => ({
  id,
  slug: id,
  title: { ar: id, en: id },
  description: null,
  rules: null,
  prizePool: null,
  teamSize: 5,
  maxParticipants: 16,
  registeredCount: 4,
  bestOf: 3,
  entryFeeEgp: 0,
  registrationOpensAt: '2026-12-10T00:00:00Z',
  registrationClosesAt: '2026-12-25T00:00:00Z',
  startsAt: '2026-12-26T18:00:00Z',
  status: 'registration',
  winnerRegistrationId: null,
  ...patch,
});

describe('featured tournament on Home', () => {
  it('prefers open registration closing soonest, skipping full ones', () => {
    const list = [
      tour('later', { registrationClosesAt: '2026-12-30T00:00:00Z' }),
      tour('full', { registeredCount: 16, registrationClosesAt: '2026-12-20T00:00:00Z' }),
      tour('soon', { registrationClosesAt: '2026-12-22T00:00:00Z' }),
    ];
    assert.equal(pickFeaturedTournament(list, NOW)?.id, 'soon');
  });

  it('falls back to a live tournament, then the next upcoming one', () => {
    assert.equal(pickFeaturedTournament([tour('done', { status: 'completed' }), tour('live', { status: 'in_progress' })], NOW)?.id, 'live');
    const notOpenYet = tour('next', { registrationOpensAt: '2026-12-21T00:00:00Z' });
    assert.equal(pickFeaturedTournament([notOpenYet], NOW)?.id, 'next');
    assert.equal(pickFeaturedTournament([tour('old', { status: 'completed' })], NOW), null);
    assert.equal(pickFeaturedTournament([], NOW), null);
  });

  it('counts seats left', () => {
    assert.equal(seatsLeft({ maxParticipants: 16, registeredCount: 4 }), 12);
    assert.equal(seatsLeft({ maxParticipants: 8, registeredCount: 9 }), 0);
  });
});

describe('tournament list filters, timeline and schedule (3.1)', () => {
  const list = [
    tour('open', {}),
    tour('full', { registeredCount: 16 }),
    tour('solo', { teamSize: 1 }),
    tour('soon', { registrationOpensAt: '2026-12-21T00:00:00Z' }),
    tour('live', { status: 'in_progress' }),
    tour('done', { status: 'completed' }),
  ];
  const ids = (f: Partial<typeof DEFAULT_TOURNAMENT_FILTERS>) => filterTournaments(list, { ...DEFAULT_TOURNAMENT_FILTERS, ...f }, NOW).map((t) => t.id);

  it('filters by format, status and free seats', () => {
    assert.equal(ids({}).length, 6);
    assert.deepEqual(ids({ format: '1' }), ['solo']);
    assert.deepEqual(ids({ status: 'open' }), ['open', 'solo']);
    assert.deepEqual(ids({ status: 'live' }), ['live']);
    assert.deepEqual(ids({ status: 'upcoming' }), ['soon']);
    assert.deepEqual(ids({ status: 'finished' }), ['done']);
    assert.deepEqual(ids({ seatsOnly: true, format: '5' }), ['open']);
  });

  it('closes registration when full or out of the window', () => {
    assert.equal(isRegistrationOpen(tour('a', {}), NOW), true);
    assert.equal(isRegistrationOpen(tour('b', { registeredCount: 16 }), NOW), false);
    assert.equal(isFull(tour('b', { registeredCount: 16 })), true);
    assert.equal(isRegistrationOpen(tour('c', { registrationClosesAt: '2026-12-01T00:00:00Z' }), NOW), false);
  });

  it('builds the timeline and orders the schedule', () => {
    const steps = tournamentTimeline(tour('x', {}), NOW);
    assert.deepEqual(steps.map((s) => [s.key, s.done]), [['opens', true], ['closes', false], ['starts', false]]);
    const m = (id: string, round: number, position: number, scheduledAt: string | null, isBye = false) => ({
      id, tournamentId: 't', round, position, participantA: null, participantB: null, winnerId: null, scoreA: null, scoreB: null,
      status: 'pending' as const, isBye, scheduledAt, reportedByRegistration: null, evidencePath: null,
    });
    const order = scheduleMatches([m('late', 1, 1, '2026-12-27T20:00:00Z'), m('bye', 1, 2, null, true), m('early', 1, 3, '2026-12-27T18:00:00Z'), m('r2', 2, 1, null)]);
    assert.deepEqual(order.map((x) => x.id), ['early', 'late', 'r2']);
  });
});

describe('result form and status labels', () => {
  it('switching the winner always leaves a valid score', () => {
    for (const bestOf of [1, 3, 5, 7]) {
      for (const from of ['a', 'b'] as const) {
        const first = scoresForWinner(bestOf, from, 0, 0);
        const to = from === 'a' ? 'b' : 'a';
        const flipped = scoresForWinner(bestOf, to, first.a, first.b);
        assert.equal(validateBestOfScore(bestOf, to, flipped.a, flipped.b), true, `BO${bestOf} ${from}->${to}`);
      }
    }
  });

  it('keeps a loser score that is still possible and drops junk input', () => {
    assert.deepEqual(scoresForWinner(3, 'b', 1, 0), { a: 1, b: 2 });
    assert.deepEqual(scoresForWinner(3, 'a', 0, Number('x')), { a: 2, b: 0 });
  });

  it('shows statuses in the player language', () => {
    assert.equal(matchStatusLabel('awaiting_confirmation', true), 'مستنية التأكيد');
    assert.equal(matchStatusLabel('ready', false), 'Ready');
    assert.equal(tournamentStatusLabel('in_progress', true), 'جارية الآن');
  });
});
