import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { checkMasteryFile, masteryProgress, type HeroMasteryFile, type MasteryReferences } from '../mastery';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../seed/${file}`, import.meta.url), 'utf8')) as unknown;
const game = read('mlbb-seed.json') as MasteryReferences;
const fresh = () => read('hero-mastery.json') as HeroMasteryFile;
/** Breaks one thing in a good file and returns what the check says. */
const broken = (change: (f: HeroMasteryFile) => void) => {
  const f = fresh();
  change(f);
  return checkMasteryFile(f, game).join('\n');
};

describe('hero mastery plans', () => {
  it('the shipped file is clean and has ten heroes', () => {
    assert.deepEqual(checkMasteryFile(fresh(), game), []);
    assert.equal(fresh().plans.length, 10);
  });
  it('names the hero and the field of a structural mistake', () => {
    assert.match(broken((f) => void delete (f.plans[0] as { gameplan?: unknown }).gameplan), /^tigreal: gameplan/);
    assert.match(broken((f) => (f.plans[1]!.tactical.summary.ar = ' ')), /franco: tactical\.summary\.ar/);
    assert.match(broken((f) => ((f.plans[0] as unknown as Record<string, unknown>).extra = 1)), /tigreal/);
    assert.match(checkMasteryFile(null, game).join(), /file/);
  });
  it('refuses heroes, skills, spells, roles and lanes that do not exist', () => {
    assert.match(broken((f) => (f.plans[0]!.heroId = 'nobody')), /nobody: is not a hero/);
    assert.match(broken((f) => (f.plans[0]!.combos[0]!.steps[0] = 's3')), /uses "s3"/);
    assert.match(broken((f) => (f.plans[0]!.combos[0]!.steps[0] = 'spell:flash')), /uses "spell:flash"/);
    assert.match(broken((f) => (f.plans[0]!.tactical.role = 'mage')), /tactical\.role "mage"/);
    assert.match(broken((f) => (f.plans[0]!.tactical.lane = 'gold')), /tactical\.lane "gold"/);
  });
  it('notices a missing level, a wrong roadmap, a lost combo and copied text', () => {
    assert.match(broken((f) => f.plans[0]!.drills.forEach((d) => d.level === 'master' && (d.level = 'pro'))), /no drill for level "master"/);
    assert.match(broken((f) => f.plans[0]!.roadmap.reverse()), /roadmap must go/);
    assert.match(broken((f) => (f.plans[0]!.drills[0]!.comboId = 'gone')), /missing combo "gone"/);
    assert.match(broken((f) => (f.plans[1]!.tactical.summary = f.plans[0]!.tactical.summary)), /franco: tactical\.summary repeats tigreal/);
    assert.match(broken((f) => f.plans.push(f.plans[0]!)), /has two plans/);
  });
  it('asks for a new look when the hero data moves to another patch', () => {
    const later = { ...game, heroes: game.heroes.map((h) => (h.id === 'tigreal' ? { ...h, gameVersionId: '9.9.9' } : h)) };
    assert.match(checkMasteryFile(fresh(), later).join(), /tigreal: written for 1\.9\.62/);
  });
  it('a level opens only when the ones below are done', () => {
    const drills = [{ id: 'a', level: 'beginner' }, { id: 'b', level: 'intermediate' }, { id: 'c', level: 'master' }] as const;
    assert.deepEqual(masteryProgress(drills, []), { done: 0, total: 3, percent: 0, level: 'beginner', complete: false });
    assert.equal(masteryProgress(drills, ['c']).level, 'beginner');
    assert.equal(masteryProgress(drills, ['a', 'b', 'old-id']).level, 'master');
    assert.equal(masteryProgress(drills, ['a', 'b', 'c']).complete, true);
  });
});
