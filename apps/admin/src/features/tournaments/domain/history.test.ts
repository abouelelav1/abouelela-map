import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { eventDetails, eventKindLabel, eventRoleLabel, type TournamentEventRow } from './history';

const ev = (over: Partial<TournamentEventRow>): TournamentEventRow => ({
  id: 1, tournament_id: 't', match_id: 'm', registration_id: null, kind: 'resolved', actor_id: null, actor_role: 'referee', data: {}, backfilled: false, created_at: '2026-12-24T10:00:00Z', ...over,
});
const fmt = (iso: string) => iso.slice(0, 10);

describe('tournament history (admin)', () => {
  it('shows an overturned score and the note', () => {
    assert.equal(eventDetails(ev({ data: { score_a: 0, score_b: 2, previous: { score_a: 2, score_b: 1 }, note: 'Replay' } }), fmt), '2-1 → 0-2 · "Replay"');
  });
  it('shows an unchanged score once', () => {
    assert.equal(eventDetails(ev({ data: { score_a: 2, score_b: 1, previous: { score_a: 2, score_b: 1 } } }), fmt), '2-1');
  });
  it('describes times and statuses, and survives missing data', () => {
    assert.equal(eventDetails(ev({ kind: 'scheduled', data: { to: '2026-12-30T18:00:00Z' } }), fmt), '2026-12-30');
    assert.equal(eventDetails(ev({ kind: 'status_changed', data: { from: 'registration', to: 'in_progress' } }), fmt), 'registration → in_progress');
    assert.equal(eventDetails(ev({ data: null }), fmt), '');
  });
  it('shows an unknown kind or role as stored', () => {
    assert.equal(eventKindLabel('new_kind', true), 'new_kind');
    assert.equal(eventRoleLabel('side_a', false), 'Side A');
  });
});
