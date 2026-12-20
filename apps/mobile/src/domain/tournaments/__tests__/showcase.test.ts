import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { countdownText, homeShowcaseTournaments, type TournamentSummary } from '../rules';

const base: TournamentSummary = {
  id: 'a', slug: 'a', title: { ar: 'a', en: 'a' }, description: null, rules: null, prizePool: null, teamSize: 5, maxParticipants: 8, registeredCount: 0,
  bestOf: 3, entryFeeEgp: 0, registrationOpensAt: '2026-12-01T00:00:00Z', registrationClosesAt: '2026-12-30T00:00:00Z', startsAt: '2026-12-31T00:00:00Z',
  status: 'registration', winnerRegistrationId: null,
};
const NOW = Date.parse('2026-12-20T12:00:00Z');

describe('home tournament carousel', () => {
  it('orders live, then open registration', () => {
    const list = homeShowcaseTournaments([
      { ...base, id: 'open-late', registrationClosesAt: '2026-12-29T00:00:00Z' },
      { ...base, id: 'live', status: 'in_progress' },
      { ...base, id: 'open-soon', registrationClosesAt: '2026-12-22T00:00:00Z' },
      { ...base, id: 'closed', registrationClosesAt: '2026-12-10T00:00:00Z' },
      { ...base, id: 'done', status: 'completed' },
    ], NOW);
    assert.deepEqual(list.map((t) => t.id), ['live', 'open-soon', 'open-late']);
  });
  it('countdown text', () => {
    assert.equal(countdownText(NOW + 3661_000, NOW), '01:01:01');
    assert.equal(countdownText(NOW + 2 * 86400_000 + 5_000, NOW), '2d 00:00:05');
    assert.equal(countdownText(NOW - 5, NOW), '00:00:00');
  });
});
