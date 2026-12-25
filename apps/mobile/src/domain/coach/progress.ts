import { MASTERY_LEVELS, type DrillFocus, type HeroRole, type MasteryLevel, type Scenario, type TestResult } from '@abouelela/shared';

/** What the phone keeps, so guests and offline players also see their progress. */
export interface HeroLevel {
  level: MasteryLevel;
  best: number;
  last: number;
  weak: DrillFocus[];
  attempts: number;
}
export interface CoachProgress {
  /** Situation id → best grade. */
  maps: Record<string, number>;
  heroes: Record<string, HeroLevel>;
}
export const EMPTY_PROGRESS: CoachProgress = { maps: {}, heroes: {} };

const FOCUS: readonly string[] = ['combo', 'timing', 'map', 'farm', 'positioning'];
export const isLevel = (v: unknown): v is MasteryLevel => (MASTERY_LEVELS as readonly unknown[]).includes(v);
const grade = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 100 ? v : null);
const record = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function parseHeroLevel(raw: unknown): HeroLevel | null {
  const r = record(raw);
  const best = grade(r.best);
  const last = grade(r.last);
  if (!isLevel(r.level) || best === null || last === null) return null;
  return { level: r.level, best, last, weak: Array.isArray(r.weak) ? r.weak.filter((x): x is DrillFocus => FOCUS.includes(x as string)) : [], attempts: Math.max(1, Number(r.attempts) || 1) };
}
export function parseProgress(raw: unknown): CoachProgress {
  const r = record(raw);
  return {
    maps: Object.fromEntries(Object.entries(record(r.maps)).filter(([, g]) => grade(g) !== null)) as Record<string, number>,
    heroes: Object.fromEntries(Object.entries(record(r.heroes)).flatMap(([id, h]) => { const p = parseHeroLevel(h); return p ? [[id, p]] : []; })),
  };
}

export const withDecision = (p: CoachProgress, id: string, g: number): CoachProgress => ({ ...p, maps: { ...p.maps, [id]: Math.max(g, p.maps[id] ?? 0) } });
export function withTest(p: CoachProgress, heroId: string, r: TestResult): CoachProgress {
  const old = p.heroes[heroId];
  const better = !old || r.score > old.best;
  return { ...p, heroes: { ...p.heroes, [heroId]: { level: better ? r.level : old.level, best: better ? r.score : old.best, last: r.score, weak: r.weak, attempts: (old?.attempts ?? 0) + 1 } } };
}
/** Server and phone together: the best of both for levels, the newest test (more attempts) for weak points. */
export function mergeProgress(a: CoachProgress, b: CoachProgress): CoachProgress {
  const maps = { ...a.maps };
  for (const [id, g] of Object.entries(b.maps)) maps[id] = Math.max(g, maps[id] ?? 0);
  const heroes = { ...a.heroes };
  for (const [id, h] of Object.entries(b.heroes)) {
    const o = heroes[id];
    if (!o) heroes[id] = h;
    else {
      const top = h.best > o.best ? h : o;
      const newest = h.attempts > o.attempts ? h : o;
      heroes[id] = { ...newest, level: top.level, best: top.best };
    }
  }
  return { maps, heroes };
}

/** Situations the player still has to get right come first, in the file's order. */
export function playlist(all: readonly Scenario[], role: HeroRole | null, maps: Readonly<Record<string, number>>): Scenario[] {
  const list = all.filter((s) => !role || s.roles.includes(role));
  return [...list.filter((s) => (maps[s.id] ?? 0) < 100), ...list.filter((s) => (maps[s.id] ?? 0) >= 100)];
}
/** The badge on top of the coach: how many situations are solved. */
export function coachRank(solved: number, total: number): MasteryLevel {
  const share = total ? solved / total : 0;
  return share >= 0.9 ? 'master' : share >= 0.6 ? 'pro' : share >= 0.25 ? 'intermediate' : 'beginner';
}

export type CoachErrorCode = 'offline' | 'signed_out' | 'suspended' | 'today' | 'unknown';
export function mapCoachError(message: string): CoachErrorCode {
  if (/already used today/i.test(message)) return 'today';
  if (/sign in required|jwt/i.test(message)) return 'signed_out';
  if (/suspended/i.test(message)) return 'suspended';
  if (/fetch|network/i.test(message)) return 'offline';
  return 'unknown';
}
