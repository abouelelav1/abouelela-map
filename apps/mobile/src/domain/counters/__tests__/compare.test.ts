import { heroCounterSchema, heroSchema } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { compareHeroes, effectivenessTier, findCounter } from '../compare';

const seed = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as {
  heroes: unknown[];
  heroCounters: unknown[];
};
const heroes = new Map(seed.heroes.map((h) => heroSchema.parse(h)).map((h) => [h.id, h]));
const counters = seed.heroCounters.map((c) => heroCounterSchema.parse(c));
const hero = (id: string) => heroes.get(id)!;

describe('hero comparison', () => {
  it('finds the editorial counter direction correctly', () => {
    const c = findCounter(counters, 'layla', 'saber');
    assert.equal(c?.counterHeroId, 'saber');
    assert.equal(findCounter(counters, 'saber', 'layla'), counters.find((x) => x.heroId === 'saber' && x.counterHeroId === 'layla') ?? null);
  });

  it('favours the hero that counters the other', () => {
    const result = compareHeroes(hero('saber'), hero('layla'), counters);
    assert.equal(result.headToHead.aCountersB?.counterHeroId, 'saber');
    assert.equal(result.verdict.kind, 'a_favoured');
    const flipped = compareHeroes(hero('layla'), hero('saber'), counters);
    assert.equal(flipped.verdict.kind, 'b_favoured');
  });

  it('reports no_data instead of guessing', () => {
    const pair = [...heroes.values()].flatMap((a) => [...heroes.values()].map((b) => [a, b] as const)).find(
      ([a, b]) => a.id !== b.id && !findCounter(counters, a.id, b.id) && !findCounter(counters, b.id, a.id),
    )!;
    assert.equal(compareHeroes(pair[0], pair[1], counters).verdict.kind, 'no_data');
  });

  it('rating deltas, edges and shared roles', () => {
    const r = compareHeroes(hero('tigreal'), hero('layla'), counters);
    assert.equal(r.ratings.length, 5);
    for (const d of r.ratings) assert.equal(d.delta, d.a - d.b);
    assert.ok(r.edges.a.includes('durability'));
    assert.deepEqual(compareHeroes(hero('layla'), hero('miya'), counters).sharedRoles, ['marksman']);
  });

  it('effectiveness tiers', () => {
    assert.equal(effectivenessTier(90), 'hard');
    assert.equal(effectivenessTier(70), 'strong');
    assert.equal(effectivenessTier(50), 'soft');
  });
});
