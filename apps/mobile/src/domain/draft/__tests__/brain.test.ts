import { heroCounterSchema, heroSchema } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import type { OfficialHeroStats } from '../../official/stats';
import { DraftThinker, smartDraft } from '../brain';
import { assignLanes, migrateDraft, type DraftState } from '../engine';
import { buildDraftMeta, mergeOfficialStats, parseSnapshot } from '../meta';

const seed = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as { heroes: unknown[]; heroCounters: unknown[] };
const heroes = seed.heroes.map((h) => heroSchema.parse(h));
const counters = seed.heroCounters.map((c) => heroCounterSchema.parse(c));
const stats = parseSnapshot();
const meta = buildDraftMeta(heroes, counters, stats);
const draft = (d: Partial<DraftState>): DraftState => ({ allies: [], enemies: [], bans: [], enemyBans: [], ...d });

describe('draft meta', () => {
  it('the bundled statistics cover every hero in the app', () => {
    assert.deepEqual(stats.rows.map((r) => r.slug).filter((s) => !meta.index.has(s)), []);
    assert.equal(stats.rows.length, heroes.length);
    assert.ok(stats.rows.every((r) => r.winRate > 0.2 && r.winRate < 0.8 && r.banRate <= 1 && r.pickRate <= 1));
  });

  it('matchups are antisymmetric and duos symmetric', () => {
    for (let a = 0; a < meta.size; a++) {
      for (let b = 0; b < meta.size; b++) {
        assert.ok(Math.abs(meta.adv[a * meta.size + b]! + meta.adv[b * meta.size + a]!) < 1e-4);
        assert.equal(meta.syn[a * meta.size + b], meta.syn[b * meta.size + a]);
      }
    }
  });

  it('ignores duos of two heroes who only play the same lane', () => {
    const i = (id: string) => meta.index.get(id)!;
    assert.equal(meta.syn[i('kagura') * meta.size + i('zhuxin')], 0);
  });

  it('official numbers replace our own table, and rare heroes earn less trust', () => {
    const i = (id: string) => meta.index.get(id)!;
    assert.ok(Math.abs(meta.adv[i('saber') * meta.size + i('ling')]! - 4.1) < 1e-4);
    assert.equal(meta.official[i('saber') * meta.size + i('ling')], 1);
    assert.ok(meta.win[i('chip')]! > meta.win[i('kalea')]! && meta.base[i('chip')]! < meta.base[i('kalea')]!);
  });

  it('merges the two live queries', () => {
    const row = (slug: string, x: Partial<OfficialHeroStats>): OfficialHeroStats => ({ slug, bigrank: 9, windowDays: 7, winRate: 0.5, pickRate: 0.01, banRate: 0, countersTop: [], countersBottom: [], teammatesTop: [], teammatesBottom: [], syncedAt: '2026-01-01', ...x });
    const entry = (slug: string | null, delta: number) => ({ officialId: 1, slug, delta, winRate: 0.5 });
    const merged = mergeOfficialStats([row('ling', { syncedAt: '2026-01-02' }), row('new', { winRate: null })], [row('ling', { countersTop: [entry('nana', 0.02), entry(null, 0.05)], countersBottom: [entry('saber', -0.04)] })]);
    assert.equal(merged.syncedAt, '2026-01-02');
    assert.deepEqual(merged.rows.map((r) => [r.slug, r.beats, r.losesTo]), [['ling', [{ slug: 'nana', delta: 0.02 }], [{ slug: 'saber', delta: 0.04 }]]]);
  });
});

describe('draft brain', () => {
  it('is repeatable and never suggests a taken hero', () => {
    const state = draft({ allies: ['ling'], enemies: ['estes', 'fredrinn'], bans: ['marcel', 'freya'], enemyBans: ['ixia', 'diggie'] });
    const r = smartDraft(meta, state);
    assert.deepEqual(r, smartDraft(meta, state));
    const taken = new Set(Object.values(state).flat());
    const named = [...r.picks.map((p) => p.heroId), ...r.bans.map((b) => b.heroId), ...r.readings.flatMap((x) => [...x.alternatives, ...(x.punish?.with ?? [])])];
    assert.ok(named.length > 8 && named.every((id) => !taken.has(id)));
    assert.equal(r.simulations, 1000);
    assert.ok(r.picks.every((p) => p.estimate !== null && p.estimate >= 30 && p.estimate <= 70 && p.reasons.length > 0));
  });

  it('thinking in slices gives the same answer as thinking at once', () => {
    const state = draft({ allies: ['kagura'], enemies: ['chou'] });
    const t = new DraftThinker(meta, state);
    for (let i = 0; i < 10; i++) t.think(100);
    const whole = smartDraft(meta, state);
    assert.deepEqual(t.report().picks.map((p) => [p.heroId, p.estimate]), whole.picks.map((p) => [p.heroId, p.estimate]));
  });

  it('rates a balanced draft above five marksmen-style picks', () => {
    const balanced = ['tigreal', 'kagura', 'bruno', 'suyou', 'yu-zhong'];
    const messy = ['layla', 'miya', 'hanabi', 'eudora', 'zilong'];
    assert.ok(smartDraft(meta, draft({ allies: balanced, enemies: messy })).estimate > 60);
    assert.ok(smartDraft(meta, draft({ allies: messy, enemies: balanced })).estimate < 40);
  });

  it('picks for the lanes that are still open', () => {
    const r = smartDraft(meta, draft({ allies: ['tigreal', 'kagura', 'bruno', 'yu-zhong'], enemies: ['chou'] }));
    const team = ['tigreal', 'kagura', 'bruno', 'yu-zhong'];
    assert.ok(r.picks.slice(0, 3).every((p) => Object.keys(assignLanes([...team, p.heroId].map((id) => heroes.find((h) => h.id === id)!))).length === 5));
  });

  it('reads why the enemy banned a hero, and how to answer', () => {
    const r = smartDraft(meta, draft({ allies: ['angela'], enemies: ['estes'], enemyBans: ['ixia', 'gatotkaca', 'diggie', 'layla'] }));
    const read = (id: string) => r.readings.find((x) => x.heroId === id)!;
    const guard = read('ixia').motives[0]!;
    assert.ok(guard.kind === 'protects' && guard.heroId === 'estes');
    assert.equal(read('ixia').punish?.heroId, 'estes');
    const combo = read('gatotkaca').motives[0]!;
    assert.ok(combo.kind === 'breaks_combo' && combo.heroId === 'angela');
    assert.equal(read('diggie').motives[0]!.kind, 'meta_ban');
    assert.deepEqual(read('layla').motives, [{ kind: 'comfort' }]);
    // Replacements play a lane the banned hero could have filled for us.
    assert.ok(read('layla').alternatives.length > 0 && read('layla').alternatives.every((id) => heroes.find((h) => h.id === id)!.lanes.includes('gold')));
  });

  it('full teams end the advice', () => {
    const r = smartDraft(meta, draft({ allies: ['tigreal', 'kagura', 'bruno', 'suyou', 'yu-zhong'], enemies: ['layla', 'miya', 'hanabi', 'eudora', 'zilong'], enemyBans: ['ixia'] }));
    assert.deepEqual([r.picks, r.bans, r.readings[0]!.alternatives, r.readings[0]!.punish], [[], [], [], null]);
  });

  it('keeps a draft saved by an older version', () => {
    const old = { allies: ['ling'], enemies: [], bans: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] };
    assert.deepEqual(migrateDraft(old), { allies: ['ling'], enemies: [], bans: ['a', 'b', 'c', 'd', 'e'], enemyBans: ['f', 'g'] });
    assert.deepEqual(migrateDraft(null), draft({}));
  });
});
