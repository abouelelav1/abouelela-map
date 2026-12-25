import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import type { Hero, HeroCounter } from '@abouelela/shared';

import type { DraftState } from '../engine';
import { buildDraftMeta, parseSnapshot } from '../meta';
import { readDraft, readTeam, traitsOf } from '../tactics';
import { HERO_TRAITS, JOBS } from '../traits';

const seed = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as { heroes: Hero[]; heroCounters: HeroCounter[] };
const stats = parseSnapshot();
const meta = buildDraftMeta(seed.heroes, seed.heroCounters, stats);
const draft = (s: Partial<DraftState>): DraftState => ({ allies: [], enemies: [], bans: [], enemyBans: [], ...s });
const hero = (id: string) => seed.heroes.find((h) => h.id === id)!;

describe('hero traits', () => {
  it('cover every hero, with known jobs only', () => {
    assert.deepEqual(seed.heroes.map((h) => h.id).filter((id) => !HERO_TRAITS.has(id)), []);
    assert.deepEqual([...HERO_TRAITS.keys()].filter((id) => !hero(id)), []);
    for (const [id, t] of HERO_TRAITS) assert.ok(t.jobs.size > 0 && [...t.jobs].every((j) => JOBS.includes(j)) && t.damage && [1, 2, 3].includes(t.peak), id);
  });
  it('a hero we have not written about yet is read from his class', () => {
    assert.ok(traitsOf({ ...hero('tigreal'), id: 'new-tank' }).jobs.has('front'));
  });
});

describe('tactical draft', () => {
  it('a team without a frontline is told so and offered one', () => {
    const r = readDraft(meta, draft({ allies: ['layla', 'eudora'], enemies: ['lancelot'] }));
    assert.equal(r.ours.needs[0], 'front');
    assert.ok(r.picks.slice(0, 3).every((p) => traitsOf(hero(p.heroId)).jobs.has('front')));
    assert.ok(r.picks[0]!.clauses.some((c) => c.kind === 'protect' && c.ally === 'layla' && c.from === 'lancelot'));
  });
  it('a fifth pick fills the empty lane and the missing magic damage', () => {
    const r = readDraft(meta, draft({ allies: ['tigreal', 'chou', 'lancelot', 'bruno'], enemies: ['miya'] }));
    for (const p of r.picks) {
      assert.equal(p.lane, 'mid');
      assert.equal(traitsOf(hero(p.heroId)).damage, 'magic');
    }
    assert.ok(r.picks.some((p) => p.synergies.some((s) => s.heroId === 'tigreal' && s.how === 'follow')));
  });
  it('win rates only break ties', () => {
    const state = draft({ allies: ['layla', 'eudora'], enemies: ['lancelot', 'tigreal'] });
    const flat = buildDraftMeta(seed.heroes, seed.heroCounters, { ...stats, rows: stats.rows.map((r) => ({ ...r, winRate: 0.5, banRate: 0 })) });
    const a = new Map(readDraft(meta, state, 200).picks.map((p) => [p.heroId, p.score]));
    for (const p of readDraft(flat, state, 200).picks) if (a.has(p.heroId)) assert.ok(Math.abs(a.get(p.heroId)! - p.score) <= 6, p.heroId);
  });
  it('the best ban is the hero that helps them most', () => {
    const r = readDraft(meta, draft({ allies: ['layla'], enemies: ['tigreal', 'ling', 'bruno', 'yu-zhong'] }));
    assert.ok(r.bans.length > 0 && r.bans.every((b) => b.lane === 'mid'));
  });
  it('reads how a team wins', () => {
    assert.equal(readTeam(['atlas', 'odette', 'pharsa'].map(hero)).plan?.kind, 'wombo');
    assert.equal(readTeam(['aldous', 'zilong', 'sun'].map(hero)).plan?.kind, 'split');
    assert.equal(readTeam([hero('miya')]).plan, null);
  });
  it('one lane does not fill the list while others are open, and taken heroes never show', () => {
    const r = readDraft(meta, draft({ allies: ['layla'], enemies: ['khufra'], bans: ['chip'], enemyBans: ['lolita'] }));
    assert.ok(r.picks.filter((p) => p.lane === 'roam').length <= 3);
    assert.ok(![...r.picks, ...r.bans].some((p) => ['layla', 'khufra', 'chip', 'lolita'].includes(p.heroId)));
  });
  it('compares only teams of three or more, and prefers a complete one', () => {
    assert.equal(readDraft(meta, draft({ allies: ['layla'], enemies: ['chou'] })).verdict, 0);
    const good = ['tigreal', 'kagura', 'bruno', 'suyou', 'yu-zhong'];
    const bad = ['layla', 'miya', 'hanabi', 'moskov', 'zilong'];
    assert.ok(readDraft(meta, draft({ allies: good, enemies: bad })).verdict > 0);
    assert.ok(readDraft(meta, draft({ allies: bad, enemies: good })).verdict < 0);
    assert.deepEqual(readDraft(meta, draft({ allies: good })).picks, []);
  });
});
