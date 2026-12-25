import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { boardAfter, buildTest, castHero, checkCoachFiles, gradeTest, itemOptions, levelOfScore, MAP_SPOTS, TEST_SIZE, type CoachQuestion, type OptionKey, type Scenario } from '../coach';
import type { HeroRole } from '../constants';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../seed/${file}`, import.meta.url), 'utf8')) as unknown;
const game = read('mlbb-seed.json') as { heroes: { id: string; roles: HeroRole[] }[] };
const maps = () => read('coach-scenarios.json') as { schemaVersion: 1; scenarios: Scenario[] };
const questions = () => read('coach-questions.json') as { schemaVersion: 1; questions: CoachQuestion[] };
const broken = (change: (s: Scenario[], q: CoachQuestion[]) => void) => {
  const [s, q] = [maps(), questions()];
  change(s.scenarios, q.questions);
  return checkCoachFiles(s, q, game).join('\n');
};

describe('coach data', () => {
  it('the shipped files are clean', () => assert.deepEqual(checkCoachFiles(maps(), questions(), game), []));
  it('names the situation and the mistake', () => {
    assert.match(broken((s) => (s[0]!.options[1]!.grade = 50)), /lord-started: needs exactly one option with grade 100/);
    assert.match(broken((s) => (s[0]!.options[0]!.at = 'nowhere' as never)), /lord-started: options\.0\.at/);
    assert.match(broken((s) => (s[0]!.heading.a9 = 'base')), /lord-started: heading/);
    assert.match(broken((s) => (s[0]!.options[0]!.steps[0]!.move.e9 = 'base')), /lord-started/);
    assert.match(broken((s) => (s[0]!.units.a1!.heroId = 'nobody')), /"nobody" is not a hero/);
    assert.match(broken((s) => (s[0]!.units.a1!.heroId = 'eudora')), /two units are eudora/);
    assert.match(broken((s) => s.splice(0, s.length, ...s.filter((x) => !x.roles.includes('support')))), /role support: has no map situation/);
    assert.match(broken((_, q) => (q[0]!.role = 'tank')), /tigreal-1: needs heroId or role/);
    assert.match(broken((_, q) => (q[0]!.why.en = 'عربي')), /tigreal-1: why\.en has Arabic/);
    assert.match(broken((_, q) => q.push(q[0]!)), /tigreal-1: is used twice/);
  });
});

describe('level test', () => {
  const s = maps().scenarios;
  const q = questions().questions;
  it('every hero gets five different items and one of them is on the map', () => {
    for (const hero of game.heroes) {
      for (const turn of [0, 1, 7]) {
        const items = buildTest(hero, q, s, turn);
        assert.equal(items.length, TEST_SIZE, hero.id);
        assert.equal(new Set(items.map((i) => i.key)).size, TEST_SIZE, hero.id);
        assert.equal(items.filter((i) => i.kind === 'scenario').length, 1);
        assert.ok(items.every((i) => i.kind === 'scenario' || !i.question.heroId || i.question.heroId === hero.id));
      }
    }
  });
  it('a hero with his own questions is asked them, and the map situation changes', () => {
    const chou = game.heroes.find((h) => h.id === 'chou')!;
    assert.equal(buildTest(chou, q, s, 0).filter((i) => i.kind === 'question' && i.question.heroId === 'chou').length, 4);
    assert.notEqual(buildTest(chou, q, s, 0)[4]!.key, buildTest(chou, q, s, 1)[4]!.key);
  });
  it('grades and names the weak points, worst first', () => {
    const items = buildTest(game.heroes.find((h) => h.id === 'miya')!, q, s, 0);
    const sheet = (g: number) => Object.fromEntries(items.map((i) => [i.key, itemOptions(i).find((o) => o.grade === g)?.key ?? 'a'])) as Record<string, OptionKey>;
    assert.deepEqual(gradeTest(items, sheet(100)), { score: 100, level: 'master', weak: [] });
    assert.equal(gradeTest(items, {}).level, 'beginner');
    assert.equal(gradeTest(items, {}).weak.length, new Set(items.map((i) => (i.kind === 'question' ? i.question.focus : i.scenario.focus))).size);
    assert.deepEqual([49, 50, 70, 90].map(levelOfScore), ['beginner', 'intermediate', 'pro', 'master']);
  });
});

describe('the board', () => {
  const lord = maps().scenarios[0]!;
  it('puts the tested hero in the player\'s place, once', () => {
    const cast = castHero(lord, 'chou'); // Chou is already a teammate
    const heroes = Object.values(cast.units).map((u) => u.heroId);
    assert.equal(cast.units[cast.me]!.heroId, 'chou');
    assert.equal(new Set(heroes).size, heroes.length);
  });
  it('follows the moves, and nobody stands on top of somebody', () => {
    for (const x of maps().scenarios)
      for (const o of [null, ...x.options])
        for (let step = 0; step <= (o?.steps.length ?? 0); step++) {
          const up = Object.values(boardAfter(x, o, step)).filter((u) => !u.down).map((u) => u.at);
          up.forEach((a, i) => up.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], (a[1] - b[1]) * 0.67) > 4.5, `${x.id} ${o?.key} step ${step}`)));
        }
    const right = lord.options.find((o) => o.grade === 100)!;
    assert.equal(boardAfter(lord, right, right.steps.length).e3!.down, true);
    assert.deepEqual(MAP_SPOTS.their_base, [91, 13]);
  });
});
