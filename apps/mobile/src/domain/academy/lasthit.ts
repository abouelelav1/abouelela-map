/**
 * Last-hit trainer rules. Fully deterministic: the same seed and the same taps
 * always give the same score, so the server can replay a run and trust the result.
 */
export const DURATION = 40_000;
export const DAMAGE = 24;
export const COOLDOWN = 300;
export const SLOTS = 4;

export type Creep = {
  id: number;
  slot: number;
  spawn: number;
  siege: boolean;
  maxHp: number;
  blows: { at: number; dmg: number }[];
};

export type Tap = [slot: number, at: number];
export type TapResult = "gold" | "early" | "cooldown" | "empty";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCreeps(seed: number): Creep[] {
  const rand = rng(seed);
  const creeps: Creep[] = [];
  for (let slot = 0; slot < SLOTS; slot++) {
    let clock = 400 + slot * 1300;
    for (;;) {
      const siege = rand() < 0.18;
      const maxHp = siege ? 160 : 100;
      const pace = 620 - 240 * (clock / DURATION);
      const blows: Creep["blows"] = [];
      let hp = maxHp;
      let at = clock + 500;
      while (hp > 0) {
        at += Math.round(pace * (0.75 + rand() * 0.5));
        const dmg = Math.round((siege ? 11 : 7) + rand() * 6);
        blows.push({ at, dmg });
        hp -= dmg;
      }
      if (at > DURATION - 300) break;
      creeps.push({ id: creeps.length, slot, spawn: clock, siege, maxHp, blows });
      clock = at + 500 + Math.round(rand() * 900);
    }
  }
  return creeps;
}

export function createRun(seed: number) {
  const creeps = buildCreeps(seed);
  const extra = new Map<number, number>();
  const closed = new Set<number>();
  let lastSwing = -Infinity;
  const score = { gold: 0, lastHits: 0, lost: 0, combo: 0, total: creeps.length };

  const hpAt = (c: Creep, t: number) => {
    let hp = c.maxHp - (extra.get(c.id) ?? 0);
    for (const blow of c.blows) {
      if (blow.at > t) break;
      hp -= blow.dmg;
    }
    return hp;
  };

  /** Close every creep that allies finished off before time t. */
  const advance = (t: number) => {
    for (const c of creeps) {
      if (closed.has(c.id) || c.spawn > t || hpAt(c, t) > 0) continue;
      closed.add(c.id);
      score.lost += 1;
      score.combo = 0;
    }
  };

  const creepIn = (slot: number, t: number) =>
    creeps.find((c) => c.slot === slot && c.spawn <= t && !closed.has(c.id)) ?? null;

  const tap = (slot: number, t: number): { result: TapResult; gold: number } => {
    advance(t);
    if (t - lastSwing < COOLDOWN) return { result: "cooldown", gold: 0 };
    const creep = creepIn(slot, t);
    if (!creep) return { result: "empty", gold: 0 };
    lastSwing = t;
    if (hpAt(creep, t) > DAMAGE) {
      extra.set(creep.id, (extra.get(creep.id) ?? 0) + DAMAGE);
      score.combo = 0;
      return { result: "early", gold: 0 };
    }
    closed.add(creep.id);
    const gold = (creep.siege ? 45 : 20) + Math.min(score.combo * 2, 10);
    score.gold += gold;
    score.lastHits += 1;
    score.combo += 1;
    return { result: "gold", gold };
  };

  return { creeps, score, hpAt, advance, creepIn, tap };
}

export function replay(seed: number, taps: Tap[]) {
  const run = createRun(seed);
  for (const [slot, at] of taps) run.tap(slot, at);
  run.advance(DURATION);
  return run.score;
}
