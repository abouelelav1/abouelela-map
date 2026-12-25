/** Games arena settings. Pure validation shared by the admin actions and tests; limits match migrations 047 and 053. */
export const GAMES = ['shadow', 'counter', 'skill', 'item', 'reaction', 'memory'] as const;
export type Game = (typeof GAMES)[number];
export const PRIZE_MAX = 1000;

type Result<T> = { ok: true; data: T } | { ok: false; error: 'bad_number' | 'invalid' };
const whole = (raw: string, min: number, max: number) => (/^\d{1,4}$/.test(raw.trim()) && Number(raw) >= min && Number(raw) <= max ? Number(raw) : null);

export interface GameSettings {
  slug: Game;
  coins_per_day: number;
  xp_per_day: number;
  is_active: boolean;
}
export function validateGame(slug: string, coins: string, xp: string, active: boolean): Result<GameSettings> {
  const game = GAMES.find((g) => g === slug);
  if (!game) return { ok: false, error: 'invalid' };
  const c = whole(coins, 0, PRIZE_MAX);
  const x = whole(xp, 0, PRIZE_MAX);
  return c === null || x === null ? { ok: false, error: 'bad_number' } : { ok: true, data: { slug: game, coins_per_day: c, xp_per_day: x, is_active: active } };
}

export interface WheelRow {
  slot: number;
  kind: 'coins' | 'xp' | 'piece';
  amount: number;
  weight: number;
}
export function validateSlice(slot: string, kind: string, amount: string, weight: string): Result<WheelRow> {
  const at = whole(slot, 0, 7);
  if (at === null || (kind !== 'coins' && kind !== 'xp' && kind !== 'piece')) return { ok: false, error: 'invalid' };
  const w = whole(weight, 1, 1000);
  const a = kind === 'piece' ? 0 : whole(amount, 1, PRIZE_MAX);
  return a === null || w === null ? { ok: false, error: 'bad_number' } : { ok: true, data: { slot: at, kind, amount: a, weight: w } };
}

/** What the AI coach pays (migration 048): `map` per first right decision, `test` per new hero level. */
export interface CoachReward {
  kind: 'map' | 'test';
  coins: number;
  xp: number;
  per_day: number;
}
export function validateReward(kind: string, coins: string, xp: string, perDay: string): Result<CoachReward> {
  if (kind !== 'map' && kind !== 'test') return { ok: false, error: 'invalid' };
  const c = whole(coins, 0, 200);
  const x = whole(xp, 0, 200);
  const d = whole(perDay, 0, 50);
  return c === null || x === null || d === null ? { ok: false, error: 'bad_number' } : { ok: true, data: { kind, coins: c, xp: x, per_day: d } };
}

/** Coins a player who takes every game prize earns in a day, plus the wheel's and the chest's average. */
export function coinsPerDay(games: readonly Pick<GameSettings, 'coins_per_day' | 'is_active'>[], wheel: readonly WheelRow[]): number {
  const total = wheel.reduce((s, w) => s + w.weight, 0);
  const spin = total ? wheel.reduce((s, w) => s + (w.kind === 'coins' ? w.amount * w.weight : 0), 0) / total : 0;
  return Math.round(games.reduce((s, g) => s + (g.is_active ? g.coins_per_day : 0), 0) + spin + 57);
}
