import type { Hero, HeroCounter, HeroRole, Lane } from '@abouelela/shared';

/**
 * Draft Assistant — team analysis and the rule-based suggestions, from the `hero_counters` table, hero
 * roles/lanes/ratings and the tier. `brain.ts` builds on it with the official statistics; these rules
 * remain the description of a team's balance. Every suggestion carries the structured reasons behind it.
 */

export const TEAM_SIZE = 5;
/** Bans of one team. */
export const MAX_BANS = 5;
export const DRAFT_LANES: readonly Lane[] = ['exp', 'jungle', 'mid', 'gold', 'roam'];

export interface DraftState {
  allies: string[];
  enemies: string[];
  /** Our bans. */
  bans: string[];
  enemyBans: string[];
}

export type DamageType = 'physical' | 'magic' | 'none';

export type Weakness =
  | 'no_frontline'
  | 'low_cc'
  | 'no_magic_damage'
  | 'no_physical_damage'
  | 'no_sustain'
  | 'fragile'
  | 'low_mobility';

export type Strength = 'strong_frontline' | 'heavy_cc' | 'mixed_damage' | 'high_mobility' | 'sustain';

export type PickReason =
  | { kind: 'counters'; heroId: string; effectiveness: number }
  | { kind: 'countered_by'; heroId: string; effectiveness: number }
  | { kind: 'fills_lane'; lane: Lane }
  | { kind: 'fixes'; weakness: Weakness }
  | { kind: 'lane_taken' }
  | { kind: 'meta'; tier: NonNullable<Hero['tier']> }
  // From the official statistics (brain.ts); points = win-rate points, rate = 0…1.
  | { kind: 'strong_against'; heroId: string; points: number }
  | { kind: 'weak_against'; heroId: string; points: number }
  | { kind: 'synergy'; heroId: string; points: number }
  | { kind: 'win_rate'; rate: number }
  | { kind: 'rare'; rate: number }
  | { kind: 'contested'; rate: number };

export type BanReason =
  | { kind: 'threatens'; heroId: string; effectiveness: number }
  | { kind: 'meta'; tier: NonNullable<Hero['tier']> }
  | { kind: 'enemy_needs_lane'; lane: Lane }
  | { kind: 'hurts'; heroId: string; points: number }
  | { kind: 'combo'; heroId: string; points: number }
  | { kind: 'win_rate'; rate: number }
  | { kind: 'contested'; rate: number };

export interface Suggestion<R> {
  heroId: string;
  /** 0–100, relative within one suggestion list. */
  score: number;
  reasons: R[];
}

export interface TeamAnalysis {
  /** Lane → hero id, from the best possible lane assignment of the picked heroes. */
  lanes: Partial<Record<Lane, string>>;
  missingLanes: Lane[];
  weaknesses: Weakness[];
  strengths: Strength[];
  damage: { physical: number; magic: number };
  averages: { durability: number; control: number; mobility: number };
}

export interface Matchup {
  allyId: string;
  enemyId: string;
  /** Positive = ally counters enemy, negative = enemy counters ally. */
  effectiveness: number;
}

export interface DraftReport {
  allies: TeamAnalysis;
  enemies: TeamAnalysis;
  matchups: Matchup[];
  /** −100 (enemy draft counters ours) … +100 (we counter them). 0 with no data. */
  advantage: number;
  picks: Suggestion<PickReason>[];
  bans: Suggestion<BanReason>[];
}

// ---------------------------------------------------------------------------------------
// Hero traits (derived from editorial roles + ratings — documented heuristics)
// ---------------------------------------------------------------------------------------

const PHYSICAL_ROLES: readonly HeroRole[] = ['marksman', 'fighter', 'assassin'];

export function damageType(hero: Pick<Hero, 'roles'>): DamageType {
  if (hero.roles.includes('mage')) return 'magic';
  if (hero.roles.some((r) => PHYSICAL_ROLES.includes(r))) return 'physical';
  return 'none';
}

export const isFrontline = (h: Pick<Hero, 'roles' | 'ratings'>) =>
  (h.roles.includes('tank') || h.roles.includes('fighter')) && (h.ratings.durability ?? 0) >= 65;
export const hasHardCc = (h: Pick<Hero, 'ratings'>) => (h.ratings.control ?? 0) >= 70;
/** Most heroes have no support rating; there the Support class stands in for it. */
export const isSustain = (h: Pick<Hero, 'roles' | 'ratings'>) => (h.ratings.support ?? (h.roles.includes('support') ? 100 : 0)) >= 70;

// ---------------------------------------------------------------------------------------
// Lane assignment: maximise the number of covered lanes (5×5 — exhaustive search is cheap)
// ---------------------------------------------------------------------------------------

export function assignLanes(team: readonly Pick<Hero, 'id' | 'lanes'>[]): Partial<Record<Lane, string>> {
  let best: Partial<Record<Lane, string>> = {};
  let bestCount = -1;
  const current: Partial<Record<Lane, string>> = {};

  const visit = (index: number, count: number) => {
    if (count + (team.length - index) <= bestCount) return; // cannot beat the best
    if (index === team.length) {
      if (count > bestCount) {
        bestCount = count;
        best = { ...current };
      }
      return;
    }
    const hero = team[index]!;
    // Prefer the hero's lanes in listed order (primary lane first).
    for (const lane of hero.lanes) {
      if (!current[lane]) {
        current[lane] = hero.id;
        visit(index + 1, count + 1);
        delete current[lane];
      }
    }
    visit(index + 1, count); // hero plays an already-covered / flex position
  };

  visit(0, 0);
  return best;
}

// ---------------------------------------------------------------------------------------
// Team analysis
// ---------------------------------------------------------------------------------------

const avg = (xs: (number | null)[]) => {
  const valid = xs.filter((v): v is number => typeof v === 'number');
  return valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : 0;
};

export function analyzeTeam(team: readonly Hero[]): TeamAnalysis {
  const lanes = assignLanes(team);
  const missingLanes = DRAFT_LANES.filter((l) => !lanes[l]);
  const damage = {
    physical: team.filter((h) => damageType(h) === 'physical').length,
    magic: team.filter((h) => damageType(h) === 'magic').length,
  };
  const averages = {
    durability: avg(team.map((h) => h.ratings.durability)),
    control: avg(team.map((h) => h.ratings.control)),
    mobility: avg(team.map((h) => h.ratings.mobility)),
  };
  const frontline = team.filter(isFrontline).length;
  const cc = team.filter(hasHardCc).length;
  const sustain = team.some(isSustain);

  const weaknesses: Weakness[] = [];
  const strengths: Strength[] = [];
  if (team.length >= 2) {
    if (frontline === 0) weaknesses.push('no_frontline');
    if (cc === 0) weaknesses.push('low_cc');
    if (team.length >= 3 && damage.magic === 0) weaknesses.push('no_magic_damage');
    if (team.length >= 3 && damage.physical === 0) weaknesses.push('no_physical_damage');
    if (team.length >= 4 && !sustain) weaknesses.push('no_sustain');
    if (team.length >= 3 && averages.durability < 40) weaknesses.push('fragile');
    // Only judged when we know the mobility of at least three of them (most heroes have no rating).
    if (team.filter((h) => h.ratings.mobility !== null).length >= 3 && averages.mobility < 35) weaknesses.push('low_mobility');

    if (frontline >= 2) strengths.push('strong_frontline');
    if (cc >= 3) strengths.push('heavy_cc');
    if (damage.magic >= 1 && damage.physical >= 1) strengths.push('mixed_damage');
    if (averages.mobility >= 65) strengths.push('high_mobility');
    if (sustain) strengths.push('sustain');
  }
  return { lanes, missingLanes, weaknesses, strengths, damage, averages };
}

// ---------------------------------------------------------------------------------------
// Counter lookups
// ---------------------------------------------------------------------------------------

export interface CounterIndex {
  /** effectiveness of `counter` against `target`, or 0. */
  get(target: string, counter: string): number;
}

export function indexCounters(counters: readonly HeroCounter[]): CounterIndex {
  const map = new Map(counters.map((c) => [`${c.heroId}>${c.counterHeroId}`, c.effectiveness]));
  return { get: (target, counter) => map.get(`${target}>${counter}`) ?? 0 };
}

const TIER_BONUS: Record<NonNullable<Hero['tier']>, number> = { S: 12, A: 7, B: 3, C: 0 };
const BAN_TIER_BONUS: Record<NonNullable<Hero['tier']>, number> = { S: 30, A: 18, B: 6, C: 0 };

export const FIXES: Record<Weakness, (h: Hero) => boolean> = {
  no_frontline: isFrontline,
  low_cc: hasHardCc,
  no_magic_damage: (h) => damageType(h) === 'magic',
  no_physical_damage: (h) => damageType(h) === 'physical',
  no_sustain: isSustain,
  fragile: (h) => (h.ratings.durability ?? 0) >= 65,
  low_mobility: (h) => (h.ratings.mobility ?? 0) >= 70,
};
const FIX_WEIGHT: Record<Weakness, number> = {
  no_frontline: 22,
  low_cc: 16,
  no_magic_damage: 16,
  no_physical_damage: 14,
  no_sustain: 8,
  fragile: 8,
  low_mobility: 5,
};

/** Validates a draft: no duplicates across sides, sizes within limits, only known heroes. */
export function sanitizeDraft(state: DraftState, known: ReadonlySet<string>): DraftState {
  const seen = new Set<string>();
  const take = (ids: readonly string[], max: number) =>
    ids.filter((id) => known.has(id) && !seen.has(id) && (seen.add(id), true)).slice(0, max);
  const bans = take(state.bans, MAX_BANS);
  const allies = take(state.allies, TEAM_SIZE);
  const enemies = take(state.enemies, TEAM_SIZE);
  const enemyBans = take(state.enemyBans, MAX_BANS);
  return { allies, enemies, bans, enemyBans };
}

/** Older versions kept both teams' bans (up to 10) in one list. */
export function migrateDraft(saved: unknown): DraftState {
  const s = (saved ?? {}) as Partial<Record<keyof DraftState, unknown>>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const bans = list(s.bans);
  return {
    allies: list(s.allies).slice(0, TEAM_SIZE),
    enemies: list(s.enemies).slice(0, TEAM_SIZE),
    bans: bans.slice(0, MAX_BANS),
    enemyBans: [...list(s.enemyBans), ...bans.slice(MAX_BANS)].slice(0, MAX_BANS),
  };
}

const normalise = <R>(list: Suggestion<R>[], limit: number): Suggestion<R>[] => {
  const sorted = list.sort((a, b) => b.score - a.score || a.heroId.localeCompare(b.heroId)).slice(0, limit);
  const max = Math.max(1, ...sorted.map((s) => s.score));
  return sorted.map((s) => ({ ...s, score: Math.max(0, Math.round((s.score / max) * 100)) }));
};

// ---------------------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------------------

export function analyzeDraft(heroes: readonly Hero[], counters: readonly HeroCounter[], rawState: DraftState, limit = 5): DraftReport {
  const byId = new Map(heroes.map((h) => [h.id, h]));
  const state = sanitizeDraft(rawState, new Set(byId.keys()));
  const allies = state.allies.map((id) => byId.get(id)!);
  const enemies = state.enemies.map((id) => byId.get(id)!);
  const index = indexCounters(counters);
  const allyAnalysis = analyzeTeam(allies);
  const enemyAnalysis = analyzeTeam(enemies);

  // Head-to-head matchups and overall advantage.
  const matchups: Matchup[] = [];
  for (const a of allies) {
    for (const e of enemies) {
      const net = index.get(e.id, a.id) - index.get(a.id, e.id);
      if (net !== 0) matchups.push({ allyId: a.id, enemyId: e.id, effectiveness: net });
    }
  }
  const total = matchups.reduce((s, m) => s + m.effectiveness, 0);
  const advantage = matchups.length ? Math.max(-100, Math.min(100, Math.round(total / Math.max(allies.length, enemies.length, 1)))) : 0;

  const taken = new Set([...state.allies, ...state.enemies, ...state.bans, ...state.enemyBans]);
  const available = heroes.filter((h) => !taken.has(h.id));

  // ---- picks ----
  const picks: Suggestion<PickReason>[] = [];
  if (allies.length < TEAM_SIZE) {
    const missing = new Set(allyAnalysis.missingLanes);
    // Weaknesses we can already anticipate with fewer than 2 picks: frontline + CC.
    const needs: Weakness[] = allies.length >= 2 ? allyAnalysis.weaknesses : allies.length === 1 ? analyzeTeam([...allies, ...allies]).weaknesses.filter((w) => w === 'no_frontline' || w === 'low_cc') : [];
    for (const hero of available) {
      const reasons: PickReason[] = [];
      let score = 10;
      for (const e of enemies) {
        const eff = index.get(e.id, hero.id);
        if (eff > 0) {
          score += eff * 0.55;
          reasons.push({ kind: 'counters', heroId: e.id, effectiveness: eff });
        }
        const risk = index.get(hero.id, e.id);
        if (risk > 0) {
          score -= risk * 0.45;
          reasons.push({ kind: 'countered_by', heroId: e.id, effectiveness: risk });
        }
      }
      const lane = hero.lanes.find((l) => missing.has(l));
      if (allies.length > 0) {
        if (lane) {
          score += 22;
          reasons.push({ kind: 'fills_lane', lane });
        } else {
          score -= 18;
          reasons.push({ kind: 'lane_taken' });
        }
      }
      for (const weakness of needs) {
        if (FIXES[weakness](hero)) {
          score += FIX_WEIGHT[weakness];
          reasons.push({ kind: 'fixes', weakness });
        }
      }
      if (hero.tier && TIER_BONUS[hero.tier] > 0) {
        score += TIER_BONUS[hero.tier];
        reasons.push({ kind: 'meta', tier: hero.tier });
      }
      picks.push({ heroId: hero.id, score, reasons: sortReasons(reasons) });
    }
  }

  // ---- bans ----
  const bans: Suggestion<BanReason>[] = [];
  if (state.bans.length < MAX_BANS) {
    const enemyMissing = new Set(enemyAnalysis.missingLanes);
    for (const hero of available) {
      const reasons: BanReason[] = [];
      let score = 0;
      for (const a of allies) {
        const eff = index.get(a.id, hero.id);
        if (eff > 0) {
          score += eff * 0.6;
          reasons.push({ kind: 'threatens', heroId: a.id, effectiveness: eff });
        }
      }
      if (hero.tier && BAN_TIER_BONUS[hero.tier] > 0) {
        score += BAN_TIER_BONUS[hero.tier];
        reasons.push({ kind: 'meta', tier: hero.tier });
      }
      if (enemies.length > 0) {
        const lane = hero.lanes.find((l) => enemyMissing.has(l));
        if (lane) {
          score += 6;
          reasons.push({ kind: 'enemy_needs_lane', lane });
        }
      }
      if (score > 0) bans.push({ heroId: hero.id, score, reasons });
    }
  }

  return {
    allies: allyAnalysis,
    enemies: enemyAnalysis,
    matchups: matchups.sort((a, b) => Math.abs(b.effectiveness) - Math.abs(a.effectiveness)),
    advantage,
    picks: normalise(picks, limit),
    bans: normalise(bans, limit),
  };
}

const REASON_ORDER: Partial<Record<PickReason['kind'], number>> = { counters: 0, fixes: 1, fills_lane: 2, meta: 3, countered_by: 4, lane_taken: 5 };
const sortReasons = (r: PickReason[]) => r.sort((a, b) => (REASON_ORDER[a.kind] ?? 9) - (REASON_ORDER[b.kind] ?? 9));
