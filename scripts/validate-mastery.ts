/**
 * Checks packages/shared/seed/hero-mastery.json: structure, both languages, and that every hero,
 * skill, battle spell, role and lane in a plan exists in the game data. CI runs it with validate-seed.
 *
 *   npx tsx scripts/validate-mastery.ts                 check the file
 *   npx tsx scripts/validate-mastery.ts --new <hero>    print an empty plan to fill in
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkMasteryFile, MASTERY_LEVELS, type HeroMasteryFile, type MasteryReferences } from '../packages/shared/src/index';

const SEED = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'packages/shared/seed');
const read = (file: string): unknown => JSON.parse(readFileSync(join(SEED, file), 'utf8'));
const game = read('mlbb-seed.json') as MasteryReferences;

function template(heroId: string) {
  const hero = game.heroes.find((h) => h.id === heroId);
  if (!hero) throw new Error(`"${heroId}" is not a hero in mlbb-seed.json`);
  const t = { ar: '', en: '' };
  return {
    heroId, gameVersionId: hero.gameVersionId, dataSource: 'editorial', expertReviewed: false,
    tactical: { role: hero.roles[0], lane: hero.lanes[0], playstyles: ['burst'], summary: t, spikes: { early: { power: 3, note: t }, mid: { power: 3, note: t }, late: { power: 3, note: t } }, weaknesses: [t, t] },
    gameplan: { early: { positioning: t, farm: t, rotation: t }, mid: { objectives: t, teamfight: t }, late: { priorities: t, winCondition: t } },
    combos: [1, 2, 3].map((n) => ({ id: `combo-${n}`, level: n < 3 ? 'basic' : 'advanced', name: t, steps: ['s1', 's2'], when: t })),
    drills: [...MASTERY_LEVELS, 'beginner', 'intermediate'].map((level, i) => ({ id: `drill-${i + 1}`, level, mode: 'practice', focus: 'combo', title: t, how: t, goal: t })),
    roadmap: MASTERY_LEVELS.map((level) => ({ level, skills: [t, t] })),
  };
}

const at = process.argv.indexOf('--new');
if (at !== -1) {
  console.log(JSON.stringify(template(process.argv[at + 1] ?? ''), null, 2));
} else {
  const file = read('hero-mastery.json');
  const errors = checkMasteryFile(file, game);
  if (errors.length) {
    console.error(`[validate-mastery] FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const { plans } = file as HeroMasteryFile;
  console.log(`[validate-mastery] OK: ${plans.length} plans, ${plans.reduce((n, p) => n + p.combos.length, 0)} combos, ${plans.reduce((n, p) => n + p.drills.length, 0)} drills, ${plans.filter((p) => !p.expertReviewed).length} waiting for an expert.`);
}
