import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { liveTiers, metaPicks, officialEdge, percent } from '../meta';
import type { MatchupEntry, OfficialHeroStats } from '../stats';

const row = (slug: string, winRate: number | null, pickRate: number, banRate = 0, top: MatchupEntry[] = [], bottom: MatchupEntry[] = []): OfficialHeroStats => ({
  slug, bigrank: 101, windowDays: 7, winRate, pickRate, banRate, countersTop: top, countersBottom: bottom, teammatesTop: [], teammatesBottom: [], syncedAt: '',
});
const vs = (slug: string, delta: number): MatchupEntry => ({ officialId: 1, slug, delta, winRate: 0.5 });

describe('official meta', () => {
  it('ranks strong and feared heroes, and leaves out rare or losing ones', () => {
    const picks = metaPicks([row('rare', 0.62, 0.001), row('losing', 0.48, 0.05, 0.9), row('strong', 0.57, 0.01), row('feared', 0.55, 0.02, 0.5), row('unknown', null, 0.1)], 5);
    assert.deepEqual(picks.map((p) => [p.slug, p.rank]), [['feared', 1], ['strong', 2]]);
  });
  it('reads a matchup from either side', () => {
    const a = row('a', 0.5, 0.1, 0, [vs('b', 0.03)]);
    const b = row('b', 0.5, 0.1);
    assert.equal(officialEdge(a, b), 0.03);
    assert.equal(officialEdge(b, a), -0.03);
    assert.equal(officialEdge(b, row('c', 0.5, 0.1)), null);
    assert.equal(officialEdge(a, null), null);
  });
  it('writes percentages', () => {
    assert.equal(percent(0.5732), '57.3%');
    assert.equal(percent(null), '—');
  });
});

describe('live tier list', () => {
  const row = (slug: string, winRate: number | null, pickRate = 0.02, banRate = 0) =>
    ({ slug, bigrank: 101, windowDays: 7, winRate, pickRate, banRate, countersTop: [], countersBottom: [], teammatesTop: [], teammatesBottom: [], syncedAt: '' });

  it('puts the strongest tenth in S and agrees with the meta page', () => {
    const board = Array.from({ length: 20 }, (_, i) => row(`h${String(i).padStart(2, '0')}`, 0.56 - i * 0.005));
    const { rows } = liveTiers(board);
    assert.deepEqual(rows.map((r) => r.tier).join(''), 'SSAAAABBBBBBCCCCCDDD');
    assert.deepEqual(rows.slice(0, 5).map((r) => r.slug), metaPicks(board, 5).map((r) => r.slug));
  });

  it('counts bans, and lists heroes with too few matches apart', () => {
    const { rows, tooFew } = liveTiers([row('won', 0.52), row('feared', 0.51, 0.02, 0.5), row('rare', 0.7, 0.001), row('none', null)]);
    assert.deepEqual(rows.map((r) => r.slug), ['feared', 'won']);
    assert.deepEqual(tooFew, ['none', 'rare']);
  });

  it('is empty without data', () => assert.deepEqual(liveTiers([]), { rows: [], tooFew: [] }));
});
