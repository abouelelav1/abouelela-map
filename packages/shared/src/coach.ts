import { z } from 'zod';

import { HERO_ROLES, type HeroRole } from './constants';
import { DRILL_FOCUS, MASTERY_LEVELS, type DrillFocus, type MasteryLevel } from './mastery';
import { heroRoleSchema, localizedTextSchema, slugSchema } from './schemas';

/**
 * The coach: animated map situations and the level test of a hero.
 *   seed/coach-scenarios.json  situations on the 5v5 map
 *   seed/coach-questions.json  short questions, for one hero or for a role
 * Checked by `npm run validate-seed`. The server keeps its own copy of the grades (`npm run coach:sql`).
 */

/** Places on the map, in percent from the top left. Our base is at the bottom left. */
const OURS = {
  base: [9, 87], base_gate: [18, 77],
  top_t3: [8, 65], top_t2: [8, 46], top_t1: [9, 27],
  mid_t3: [23, 73], mid_t2: [31, 64], mid_t1: [40, 57],
  bottom_t3: [27, 92], bottom_t2: [46, 92], bottom_t1: [66, 91],
  jungle_top: [20, 52], jungle_bottom: [44, 77],
  river_top: [24, 25], pit_top: [36, 29], bush_top: [27, 38], bush_pit_top: [45, 27], river_mid: [45, 43],
  mid_ours: [46, 53],
} as const;
type OurSpot = keyof typeof OURS;
/** The same place on their side: `their_mid_t1`, `their_jungle_top`… (mirrored through the centre). */
export type MapSpot = OurSpot | `their_${OurSpot}` | 'mid_center' | 'top_corner' | 'bottom_corner' | 'pit_bottom' | 'bush_pit_bottom' | 'bush_bottom' | 'river_bottom';
export type MapPoint = readonly [x: number, y: number];

const flip = ([x, y]: MapPoint): MapPoint => [100 - x, 100 - y];
export const MAP_SPOTS = Object.freeze({
  ...OURS,
  ...Object.fromEntries(Object.entries(OURS).map(([k, p]) => [`their_${k}`, flip(p as MapPoint)])),
  mid_center: [50, 50],
  top_corner: [12, 12],
  bottom_corner: [88, 88],
  pit_bottom: flip(OURS.pit_top),
  bush_pit_bottom: flip(OURS.bush_pit_top),
  bush_bottom: flip(OURS.bush_top),
  river_bottom: flip(OURS.river_top),
} as unknown as Record<MapSpot, MapPoint>);

/** A named place, or [x, y] in percent for anywhere else. */
export const placeSchema = z.union([
  z.string().refine((s): s is MapSpot => s in MAP_SPOTS, 'is not a place on the map'),
  z.tuple([z.number().min(2).max(98), z.number().min(2).max(98)]),
]);
export type Place = z.infer<typeof placeSchema>;
export const pointOf = (p: Place): MapPoint => (typeof p === 'string' ? MAP_SPOTS[p as MapSpot] : p);

const unitIdSchema = z.string().regex(/^[ae][1-5]$/, 'must be a1–a5 or e1–e5');
const moveSchema = z.record(unitIdSchema, placeSchema);
const text = localizedTextSchema;

/** 100 = the best decision here, 50 = works, 0 = a mistake. */
export const GRADES = [100, 50, 0] as const;
const gradeSchema = z.union([z.literal(100), z.literal(50), z.literal(0)]);
export type Grade = z.infer<typeof gradeSchema>;

export const scenarioSchema = z
  .object({
    /** Never reuse or rename: progress is saved by it. */
    id: slugSchema,
    /** Roles this decision belongs to. The hero of a level test takes the place of `me`. */
    roles: z.array(heroRoleSchema).min(1),
    /** Only for these heroes; leave it out for every hero of the roles. */
    heroIds: z.array(slugSchema).min(1).optional(),
    level: z.enum(MASTERY_LEVELS),
    focus: z.enum(DRILL_FOCUS),
    /** Match time, m:ss. */
    clock: z.string().regex(/^\d{1,2}:[0-5]\d$/),
    objective: z.enum(['lord', 'turtle']).nullable(),
    /** Where the objective or the thing to look at is. */
    hotspot: placeSchema.nullable(),
    title: text,
    /** Under the map, like "They started Lord • 5 v 3". */
    status: text,
    question: text,
    me: unitIdSchema,
    units: z.record(unitIdSchema, z.object({ heroId: slugSchema, at: placeSchema }).strict()),
    /** Where units are heading while the player decides (dotted arrows). */
    heading: moveSchema,
    options: z
      .array(
        z
          .object({
            key: z.enum(['a', 'b', 'c']),
            at: placeSchema,
            label: text,
            tag: text,
            grade: gradeSchema,
            /** What happens, move by move. */
            steps: z.array(z.object({ text, move: moveSchema, down: z.array(unitIdSchema).optional(), look: placeSchema.optional() }).strict()).min(2).max(4),
            /** The coach's last word. */
            lesson: text,
          })
          .strict(),
      )
      .length(3),
  })
  .strict();
export type Scenario = z.infer<typeof scenarioSchema>;
export type ScenarioOption = Scenario['options'][number];
export type OptionKey = ScenarioOption['key'];
export const scenarioFileSchema = z.object({ schemaVersion: z.literal(1), scenarios: z.array(scenarioSchema) }).strict();

export const coachQuestionSchema = z
  .object({
    id: slugSchema,
    /** Exactly one of the two. */
    heroId: slugSchema.optional(),
    role: heroRoleSchema.optional(),
    focus: z.enum(DRILL_FOCUS),
    situation: text,
    options: z.array(z.object({ key: z.enum(['a', 'b', 'c']), text, grade: gradeSchema }).strict()).length(3),
    why: text,
  })
  .strict();
export type CoachQuestion = z.infer<typeof coachQuestionSchema>;
export const questionFileSchema = z.object({ schemaVersion: z.literal(1), questions: z.array(coachQuestionSchema) }).strict();

// ---------------------------------------------------------------------------------------
// The level test
// ---------------------------------------------------------------------------------------

export const TEST_SIZE = 5;
/** Average grade needed for a level. The server uses the same numbers (migration 048). */
export const LEVEL_FROM: Record<MasteryLevel, number> = { beginner: 0, intermediate: 50, pro: 70, master: 90 };
export const levelOfScore = (score: number): MasteryLevel => [...MASTERY_LEVELS].reverse().find((l) => score >= LEVEL_FROM[l]) ?? 'beginner';

/** What the server knows an item by. */
export const questionKey = (id: string) => `q:${id}`;
export const scenarioKey = (id: string) => `map:${id}`;

export type TestItem = { kind: 'question'; key: string; question: CoachQuestion } | { kind: 'scenario'; key: string; scenario: Scenario };

export const scenariosFor = (all: readonly Scenario[], hero: { id: string; roles: readonly HeroRole[] }): Scenario[] =>
  all.filter((s) => (s.heroIds ? s.heroIds.includes(hero.id) : s.roles.some((r) => hero.roles.includes(r))));

/**
 * Five items for a hero: his own questions first, then his role's, and a map situation last.
 * `turn` changes on every attempt, so a second try is not the same test when there is more to ask.
 */
export function buildTest(hero: { id: string; roles: readonly HeroRole[] }, questions: readonly CoachQuestion[], scenarios: readonly Scenario[], turn: number): TestItem[] {
  const rotate = <T>(list: T[]): T[] => (list.length ? [...list.slice(turn % list.length), ...list.slice(0, turn % list.length)] : list);
  const own = rotate(questions.filter((q) => q.heroId === hero.id));
  // The main role first: a fighter / tank is asked as a fighter before he is asked as a tank.
  const byRole = hero.roles.flatMap((role) => rotate(questions.filter((q) => q.role === role)));
  const map = rotate(scenariosFor(scenarios, hero)).slice(0, 1);
  const asked = [...own, ...byRole].slice(0, TEST_SIZE - map.length);
  return [
    ...asked.map((question): TestItem => ({ kind: 'question', key: questionKey(question.id), question })),
    ...map.map((scenario): TestItem => ({ kind: 'scenario', key: scenarioKey(scenario.id), scenario })),
  ];
}
/** True when some of the questions were written for this hero. */
export const hasOwnQuestions = (heroId: string, questions: readonly CoachQuestion[]) => questions.some((q) => q.heroId === heroId);

export const itemOptions = (item: TestItem): readonly { key: OptionKey; grade: Grade }[] => (item.kind === 'question' ? item.question.options : item.scenario.options);
export const itemFocus = (item: TestItem): DrillFocus => (item.kind === 'question' ? item.question.focus : item.scenario.focus);

export interface TestResult {
  score: number;
  level: MasteryLevel;
  /** What to train, most points lost first. */
  weak: DrillFocus[];
}
export function gradeTest(items: readonly TestItem[], answers: Readonly<Record<string, OptionKey>>): TestResult {
  const lost = new Map<DrillFocus, number>();
  let sum = 0;
  for (const item of items) {
    const grade = itemOptions(item).find((o) => o.key === answers[item.key])?.grade ?? 0;
    sum += grade;
    if (grade < 100) lost.set(itemFocus(item), (lost.get(itemFocus(item)) ?? 0) + 100 - grade);
  }
  const score = items.length ? Math.round(sum / items.length) : 0;
  return { score, level: levelOfScore(score), weak: [...lost].sort((a, b) => b[1] - a[1]).map(([f]) => f) };
}

/** Puts the tested hero in the player's place; a teammate or enemy who already is that hero swaps with him. */
export function castHero(scenario: Scenario, heroId: string | null): Scenario {
  const mine = scenario.units[scenario.me];
  if (!heroId || !mine || mine.heroId === heroId) return scenario;
  const units = Object.fromEntries(
    Object.entries(scenario.units).map(([id, u]) => [id, id === scenario.me ? { ...u, heroId } : u.heroId === heroId ? { ...u, heroId: mine.heroId } : u]),
  );
  return { ...scenario, units };
}

/** Where every unit stands, and who has fallen, after `step` moves of an option (0 = the start). */
export function boardAfter(scenario: Scenario, option: ScenarioOption | null, step: number): Record<string, { heroId: string; at: MapPoint; down: boolean }> {
  const board = Object.fromEntries(Object.entries(scenario.units).map(([id, u]) => [id, { heroId: u.heroId, place: u.at, down: false }]));
  for (const s of option?.steps.slice(0, step) ?? []) {
    for (const [id, to] of Object.entries(s.move)) if (board[id]) board[id].place = to;
    for (const id of s.down ?? []) if (board[id]) board[id].down = true;
  }
  // Units keep clear of the objective's sign, and of the three spots while the player is choosing.
  const taken: MapPoint[] = [];
  if (scenario.objective && scenario.hotspot) {
    const [x, y] = pointOf(scenario.hotspot);
    // Above the top pit, below the bottom one.
    const away = y > 50 ? 1 : -1;
    taken.push([x - 5, y + 17 * away], [x + 5, y + 17 * away], [x, y + 11 * away]);
  }
  if (step === 0) taken.push(...scenario.options.map((o) => pointOf(o.at)));
  return spread(board, taken);
}

/** Heroes sent to the same place stand around it instead of on top of each other. */
const RING: MapPoint[] = [[0, 0], [8, 3], [-8, -3], [2, -12], [-2, 12], [9, -9], [-9, 9], [-9, -14], [9, 14], [16, 2], [-16, -2], [16, -14], [-16, 14]];
function spread(board: Record<string, { heroId: string; place: Place; down: boolean }>, taken: readonly MapPoint[]) {
  const placed: MapPoint[] = [...taken];
  const out: Record<string, { heroId: string; at: MapPoint; down: boolean }> = {};
  for (const [id, u] of Object.entries(board)) {
    const [x, y] = pointOf(u.place);
    const room = (p: MapPoint) => Math.min(...placed.map((q) => Math.hypot(p[0] - q[0], (p[1] - q[1]) * 0.67)), 99);
    const places = RING.map(([dx, dy]): MapPoint => [Math.min(96, Math.max(4, x + dx)), Math.min(94, Math.max(6, y + dy))]);
    // In a crowd: the first free place, or the one with the most room.
    const free = places.find((p) => room(p) >= 7) ?? places.reduce((a, b) => (room(b) > room(a) ? b : a));
    if (!u.down) placed.push(free);
    out[id] = { heroId: u.heroId, at: free, down: u.down };
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------------------

const ARABIC = /[\u0600-\u06FF]/;
type Raw = { scenarios?: { id?: unknown }[]; questions?: { id?: unknown }[] } | null;
const explain = (raw: unknown, key: 'scenarios' | 'questions', issues: readonly { path: PropertyKey[]; message: string }[]) =>
  issues.map((i) => {
    const [top, index, ...rest] = i.path;
    const name = top === key && typeof index === 'number' ? String((raw as Raw)?.[key]?.[index]?.id ?? `#${index}`) : null;
    return `${name ? `${name}: ${rest.join('.')}` : i.path.join('.') || 'file'}: ${i.message}`;
  });

function eachText(value: unknown, path: string, visit: (t: { ar: string; en: string }, path: string) => void): void {
  if (Array.isArray(value)) value.forEach((v, i) => eachText(v, `${path}[${i}]`, visit));
  else if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    if (typeof v.ar === 'string' && typeof v.en === 'string') visit(v as { ar: string; en: string }, path);
    else for (const [k, x] of Object.entries(v)) eachText(x, path ? `${path}.${k}` : k, visit);
  }
}

/** Every problem in both files, in words that say where it is. */
export function checkCoachFiles(rawScenarios: unknown, rawQuestions: unknown, refs: { heroes: readonly { id: string; roles: readonly string[] }[] }): string[] {
  const s = scenarioFileSchema.safeParse(rawScenarios);
  const q = questionFileSchema.safeParse(rawQuestions);
  const errors = [...(s.success ? [] : explain(rawScenarios, 'scenarios', s.error.issues)), ...(q.success ? [] : explain(rawQuestions, 'questions', q.error.issues))];
  if (!s.success || !q.success) return errors;
  const heroes = new Map(refs.heroes.map((h) => [h.id, h]));
  const seenText = new Map<string, string>();
  const common = (id: string, value: object, options: readonly { key: string; grade: number }[], say: (m: string) => void) => {
    if (options.map((o) => o.key).join('') !== 'abc') say('options must be a, b, c in this order');
    if (options.filter((o) => o.grade === 100).length !== 1) say('needs exactly one option with grade 100');
    eachText(value, '', (t, path) => {
      if (!ARABIC.test(t.ar)) say(`${path}.ar has no Arabic`);
      if (ARABIC.test(t.en)) say(`${path}.en has Arabic in it`);
      if (t.ar.length < 40) return;
      const before = seenText.get(t.ar);
      if (before) say(`${path} repeats ${before}`);
      else seenText.set(t.ar, `${id} ${path}`);
    });
  };

  const ids = new Set<string>();
  for (const x of s.data.scenarios) {
    const say = (m: string) => errors.push(`${x.id}: ${m}`);
    if (ids.has(x.id)) say('is used twice');
    ids.add(x.id);
    common(x.id, x, x.options, say);
    if (!x.units[x.me]) say(`me "${x.me}" is not one of the units`);
    if (!x.me.startsWith('a')) say('me must be on our side');
    const cast = Object.values(x.units).map((u) => u.heroId);
    cast.forEach((h, i) => cast.indexOf(h) !== i && say(`two units are ${h}`));
    for (const h of [...cast, ...(x.heroIds ?? [])]) if (!heroes.has(h)) say(`"${h}" is not a hero in mlbb-seed.json`);
    const mine = heroes.get(x.units[x.me]?.heroId ?? '');
    if (mine && !mine.roles.some((r) => (x.roles as readonly string[]).includes(r))) say(`${mine.id} does not play the roles of this situation`);
    const known = (list: Iterable<string>, where: string) => [...list].forEach((u) => !x.units[u] && say(`${where} moves "${u}", who is not on the map`));
    known(Object.keys(x.heading), 'heading');
    for (const o of x.options) {
      const fallen = new Set<string>();
      o.steps.forEach((step, i) => {
        known([...Object.keys(step.move), ...(step.down ?? [])], `option ${o.key} step ${i + 1}`);
        for (const u of Object.keys(step.move)) if (fallen.has(u)) say(`option ${o.key} step ${i + 1} moves "${u}", who is already down`);
        step.down?.forEach((u) => fallen.add(u));
      });
    }
  }
  const questionIds = new Set<string>();
  for (const x of q.data.questions) {
    const say = (m: string) => errors.push(`${x.id}: ${m}`);
    if (questionIds.has(x.id)) say('is used twice');
    questionIds.add(x.id);
    common(x.id, x, x.options, say);
    if (Boolean(x.heroId) === Boolean(x.role)) say('needs heroId or role, not both');
    if (x.heroId && !heroes.has(x.heroId)) say(`"${x.heroId}" is not a hero in mlbb-seed.json`);
  }
  // Every hero must get a full test.
  for (const role of HERO_ROLES) {
    if (!s.data.scenarios.some((x) => !x.heroIds && x.roles.includes(role))) errors.push(`role ${role}: has no map situation`);
    if (q.data.questions.filter((x) => x.role === role).length < TEST_SIZE - 1) errors.push(`role ${role}: needs at least ${TEST_SIZE - 1} questions`);
  }
  return errors;
}
