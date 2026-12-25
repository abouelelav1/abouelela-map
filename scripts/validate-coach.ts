/**
 * Coach data: packages/shared/seed/coach-scenarios.json and coach-questions.json.
 *
 *   npx tsx scripts/validate-coach.ts                    check both files (CI runs it with validate-seed)
 *   npx tsx scripts/validate-coach.ts --new-map <id>     print an empty map situation to fill in
 *   npx tsx scripts/validate-coach.ts --new-question <hero or role>
 *   npx tsx scripts/validate-coach.ts --sql              the server's copy of the grades, for a migration
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkCoachFiles, HERO_ROLES, questionKey, scenarioKey, type CoachQuestion, type Hero, type Scenario } from '../packages/shared/src/index';

const SEED = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'packages/shared/seed');
const read = (file: string): unknown => JSON.parse(readFileSync(join(SEED, file), 'utf8'));
const game = read('mlbb-seed.json') as { heroes: Hero[] };
const [flag, arg = ''] = process.argv.slice(2);
const t = { ar: '', en: '' };
const print = (v: unknown) => console.log(JSON.stringify(v, null, 2));

if (flag === '--new-map') {
  const at = ['bush_top', 'mid_ours', 'top_t1'];
  print({
    id: arg || 'new-situation', roles: ['tank'], level: 'beginner', focus: 'map', clock: '5:00', objective: 'turtle', hotspot: 'pit_bottom', title: t, status: t, question: t,
    me: 'a1', units: { a1: { heroId: 'tigreal', at: 'mid_ours' }, e1: { heroId: 'franco', at: 'their_mid_ours' } }, heading: { e1: 'mid_center' },
    options: ['a', 'b', 'c'].map((key, i) => ({ key, at: at[i], label: t, tag: t, grade: [100, 50, 0][i], steps: [{ text: t, move: { a1: at[i] }, look: at[i] }, { text: t, move: {}, down: [] }], lesson: t })),
  });
} else if (flag === '--new-question') {
  const role = (HERO_ROLES as readonly string[]).includes(arg);
  if (!role && !game.heroes.some((h) => h.id === arg)) throw new Error(`"${arg}" is not a hero or a role`);
  print({ id: `${arg}-5`, ...(role ? { role: arg } : { heroId: arg }), focus: 'timing', situation: t, options: ['a', 'b', 'c'].map((key, i) => ({ key, text: t, grade: [100, 50, 0][i] })), why: t });
} else {
  const s = read('coach-scenarios.json') as { scenarios: Scenario[] };
  const q = read('coach-questions.json') as { questions: CoachQuestion[] };
  const errors = checkCoachFiles(s, q, game);
  if (errors.length) {
    console.error(`[validate-coach] FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  if (flag === '--sql') {
    const row = (key: string, hero: string | undefined, focus: string, options: readonly { key: string; grade: number }[]) =>
      `  ('${key}', ${hero ? `'${hero}'` : 'null'}, '${focus}', '${JSON.stringify(Object.fromEntries(options.map((o) => [o.key, o.grade])))}')`;
    const rows = [...s.scenarios.map((x) => row(scenarioKey(x.id), undefined, x.focus, x.options)), ...q.questions.map((x) => row(questionKey(x.id), x.heroId, x.focus, x.options))];
    console.log(`insert into public.coach_items (key, hero_slug, focus, grades) values\n${rows.join(',\n')}\non conflict (key) do update set hero_slug = excluded.hero_slug, focus = excluded.focus, grades = excluded.grades;`);
  } else {
    console.log(`[validate-coach] OK: ${s.scenarios.length} map situations, ${q.questions.length} questions, ${new Set(q.questions.flatMap((x) => x.heroId ?? [])).size} heroes with their own test.`);
  }
}
