import { heroCounterSchema, heroSchema, type Hero } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { analyzeDraft, analyzeTeam, assignLanes, damageType, sanitizeDraft } from '../engine';

const seed = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as {
  heroes: unknown[];
  heroCounters: unknown[];
};
const heroes = seed.heroes.map((h) => heroSchema.parse(h));
const counters = seed.heroCounters.map((c) => heroCounterSchema.parse(c));
const H = (id: string) => heroes.find((h) => h.id === id) as Hero;

describe('draft engine — team analysis', () => {
  it('derives damage types from roles', () => {
    assert.equal(damageType(H('eudora')), 'magic');
    assert.equal(damageType(H('layla')), 'physical');
    assert.equal(damageType(H('tigreal')), 'none');
  });

  it('assigns lanes to maximise coverage (flex heroes move aside)', () => {
    // Chou can play EXP or Roam; with Tigreal on Roam he must take EXP.
    const lanes = assignLanes([H('chou'), H('tigreal')]);
    assert.equal(lanes.roam, 'tigreal');
    assert.equal(lanes.exp, 'chou');
  });

  it('flags a squishy no-frontline, no-magic team', () => {
    const team = analyzeTeam([H('layla'), H('miya'), H('ling')]);
    assert.ok(team.weaknesses.includes('no_frontline'));
    assert.ok(team.weaknesses.includes('no_magic_damage'));
    assert.ok(team.weaknesses.includes('fragile'));
    assert.deepEqual(team.missingLanes.sort(), ['exp', 'mid', 'roam']);
  });

  it('recognises a balanced team', () => {
    const team = analyzeTeam([H('tigreal'), H('balmond'), H('saber'), H('kagura'), H('layla')]);
    assert.deepEqual(team.weaknesses, []); // Tigreal (support 70) covers sustain
    assert.ok(team.strengths.includes('strong_frontline'));
    assert.ok(team.strengths.includes('mixed_damage'));
    assert.deepEqual(team.missingLanes, []);
  });
});

describe('draft engine — suggestions', () => {
  it('suggests counters to enemy picks and explains why', () => {
    const report = analyzeDraft(heroes, counters, { allies: [], enemies: ['layla'], bans: [], enemyBans: [] });
    const layCounters = counters.filter((c) => c.heroId === 'layla').map((c) => c.counterHeroId);
    assert.ok(layCounters.length > 0);
    assert.ok(layCounters.includes(report.picks[0]!.heroId), 'top pick counters Layla');
    assert.ok(report.picks[0]!.reasons.some((r) => r.kind === 'counters' && r.heroId === 'layla'));
    assert.equal(report.picks[0]!.score, 100);
  });

  it('never suggests picked or banned heroes', () => {
    const state = { allies: ['tigreal'], enemies: ['layla', 'saber'], bans: ['ling', 'kagura'], enemyBans: [] };
    const report = analyzeDraft(heroes, counters, state, 20);
    const taken = new Set([...state.allies, ...state.enemies, ...state.bans]);
    assert.ok(report.picks.every((p) => !taken.has(p.heroId)));
    assert.ok(report.bans.every((p) => !taken.has(p.heroId)));
  });

  it('fills missing lanes and fixes weaknesses before duplicating roles', () => {
    const report = analyzeDraft(heroes, counters, { allies: ['layla', 'ling', 'eudora'], enemies: [], bans: [], enemyBans: [] }, 12);
    const top = report.picks[0]!;
    assert.ok(top.reasons.some((r) => r.kind === 'fills_lane'));
    assert.ok(top.reasons.some((r) => r.kind === 'fixes' && r.weakness === 'no_frontline'));
    const miya = report.picks.find((p) => p.heroId === 'miya');
    assert.ok(!miya || miya.score < top.score);
  });

  it('bans heroes that threaten our picks', () => {
    const threat = counters.find((c) => c.heroId === 'layla')!;
    const report = analyzeDraft(heroes, counters, { allies: ['layla'], enemies: [], bans: [], enemyBans: [] }, 12);
    const ban = report.bans.find((b) => b.heroId === threat.counterHeroId);
    assert.ok(ban?.reasons.some((r) => r.kind === 'threatens' && r.heroId === 'layla'));
  });

  it('advantage is positive when our picks counter theirs', () => {
    const c = counters[0]!; // c.counterHeroId counters c.heroId
    const report = analyzeDraft(heroes, counters, { allies: [c.counterHeroId], enemies: [c.heroId], bans: [], enemyBans: [] });
    assert.ok(report.advantage > 0);
    const flipped = analyzeDraft(heroes, counters, { allies: [c.heroId], enemies: [c.counterHeroId], bans: [], enemyBans: [] });
    assert.ok(flipped.advantage < 0);
  });

  it('full teams get no pick suggestions; sanitize drops duplicates and unknown ids', () => {
    const full = analyzeDraft(heroes, counters, { allies: ['tigreal', 'chou', 'saber', 'kagura', 'layla'], enemies: [], bans: [], enemyBans: [] });
    assert.equal(full.picks.length, 0);
    const clean = sanitizeDraft({ allies: ['layla', 'ghost', 'layla'], enemies: ['layla', 'miya'], bans: ['miya'], enemyBans: [] }, new Set(heroes.map((h) => h.id)));
    assert.deepEqual(clean, { allies: ['layla'], enemies: [], bans: ['miya'], enemyBans: [] });
  });

  it('handles reference-only heroes across the full 133-hero roster cleanly', () => {
    const refHeroes = heroes.filter((h) => h.dataSource === 'reference');
    assert.ok(refHeroes.length >= 100, 'expected expanded reference roster');
    const sample = refHeroes.slice(0, 3);
    const analysis = analyzeTeam(sample);
    assert.ok(Number.isFinite(analysis.averages.durability));
    assert.ok(Number.isFinite(analysis.averages.control));
    assert.ok(Number.isFinite(analysis.averages.mobility));
    const report = analyzeDraft(heroes, counters, { allies: [sample[0]!.id], enemies: [sample[1]!.id], bans: [sample[2]!.id], enemyBans: [] }, 10);
    assert.ok(report.picks.length > 0);
    assert.ok(report.picks.every((p) => Number.isFinite(p.score) && p.score >= 0 && p.score <= 100));
    assert.ok(report.bans.every((b) => Number.isFinite(b.score) && b.score >= 0 && b.score <= 100));
    assert.ok(Number.isFinite(report.advantage) && report.advantage >= -100 && report.advantage <= 100);
  });
});
