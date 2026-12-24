import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HISTORY_KINDS, historyActorLabel, historyLine, parseHistory } from '../history';

const row = (over: Record<string, unknown> = {}) => ({
  id: 5, match_id: 'm1', registration_id: null, kind: 'reported', actor_role: 'side_a', data: { score_a: 2, score_b: 1 }, reason: null, backfilled: false, created_at: '2026-12-24T10:00:00Z', ...over,
});
const fmt = (iso: string) => iso.slice(0, 10);

describe('tournament history', () => {
  it('reads a full row', () => {
    const [e] = parseHistory([row({ kind: 'resolved', actor_role: 'referee', data: { score_a: 0, score_b: 2, note: 'Replay checked', previous: { score_a: 2, score_b: 1 } } })]);
    assert.deepEqual(e?.score, { a: 0, b: 2 });
    assert.deepEqual(e?.previousScore, { a: 2, b: 1 });
    assert.equal(e?.note, 'Replay checked');
    assert.match(historyLine(e!, false, fmt), /Changed the result from .*2–1.* to .*0–2/);
  });

  it('says "set", not "changed", when the referee keeps the reported score', () => {
    const [e] = parseHistory([row({ kind: 'resolved', data: { score_a: 2, score_b: 1, previous: { score_a: 2, score_b: 1 } } })]);
    assert.match(historyLine(e!, false, fmt), /^Set the final result/);
  });

  it('skips unknown kinds, bad dates and junk', () => {
    assert.equal(parseHistory([row({ kind: 'teleported' }), row({ created_at: 'x' }), null, row()]).length, 1);
    assert.deepEqual(parseHistory(null), []);
  });

  it('keeps private fields empty when the server withholds them', () => {
    const [e] = parseHistory([row({ kind: 'disputed', data: {} })]);
    assert.equal(e?.disputeReason, null);
    assert.equal(e?.evidencePath, null);
  });

  it('names the sides', () => {
    const [e] = parseHistory([row({ actor_role: 'side_b' })]);
    assert.equal(historyActorLabel(e!, { a: 'Karim', b: 'Omar' }, true), 'Omar');
    assert.equal(historyActorLabel(e!, {}, false), 'Side B');
  });

  it('has a line in both languages for every kind', () => {
    for (const kind of HISTORY_KINDS) {
      const [e] = parseHistory([row({ kind, data: kind === 'status_changed' ? { to: 'in_progress' } : {} })]);
      assert.ok(historyLine(e!, true, fmt).length > 3 && historyLine(e!, false, fmt).length > 3, kind);
      assert.doesNotMatch(historyLine(e!, true, fmt), /undefined|null/, kind);
    }
  });
});
