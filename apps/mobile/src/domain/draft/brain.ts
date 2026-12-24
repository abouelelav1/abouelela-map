import type { Hero, Lane } from '@abouelela/shared';

import {
  DRAFT_LANES,
  MAX_BANS,
  TEAM_SIZE,
  FIXES,
  analyzeTeam,
  assignLanes,
  damageType,
  hasHardCc,
  isFrontline,
  sanitizeDraft,
  type BanReason,
  type DraftState,
  type PickReason,
  type Suggestion,
  type Weakness,
} from './engine';
import type { DraftMeta } from './meta';

/**
 * The draft brain. For every serious candidate it plays the rest of the draft many times (both teams
 * keep picking sensible heroes for their open lanes) and keeps the picks whose finished drafts look best.
 *
 * A finished draft is scored in win-rate points: each hero's own edge, every head-to-head, every duo,
 * and a penalty for team holes. The first three are official statistics; the hole penalties are our
 * judgement. The result is an estimate for comparing drafts, not a promise about a match.
 */

/** Finished drafts played per question, shared between the shortlisted heroes. */
export const SIMULATIONS = 1000;
const SHORTLIST = 10;

/** Win-rate points lost for a hole in a finished team (editorial). */
const HOLE = { lane: 14, frontline: 4, cc: 2.5, magic: 3.5, physical: 3 } as const;
/** Independent edges overlap in a real match, so the total is damped, and the estimate stays modest. */
const DAMPING = 0.8;
const MAX_EDGE = 20;

const FIX_POINTS: Partial<Record<Weakness, number>> = { no_frontline: 4, low_cc: 2.5, no_magic_damage: 3.5, no_physical_damage: 3, no_sustain: 1, fragile: 1 };
const LANE_TAKEN = 14;
const FILLS_LANE = 2;

/** Edges smaller than this are not worth telling the player about. */
const NOTABLE = 1.2;
const CONTESTED_BAN = 0.2;
/** Credited points (after trusting rare heroes less) that make a win rate worth mentioning. */
const STRONG_BASE = 1.5;
const RARE_PICK = 0.005;

export interface SmartSuggestion<R> extends Suggestion<R> {
  /** Estimated chance (0–100) of the draft that includes this pick; null for bans. */
  estimate: number | null;
}

export type BanMotive =
  | { kind: 'protects'; heroId: string; points: number; official: boolean }
  | { kind: 'breaks_combo'; heroId: string; points: number }
  | { kind: 'meta_ban'; rate: number }
  | { kind: 'high_win'; rate: number }
  | { kind: 'denies_lane'; lane: Lane }
  | { kind: 'comfort' };

export interface BanReading {
  heroId: string;
  side: 'allies' | 'enemies';
  /** Strongest first. */
  motives: BanMotive[];
  /** Their hero this ban protects, with free heroes of ours that still beat him. */
  punish: { heroId: string; with: string[] } | null;
  /** Free heroes that do the banned hero's job best in this draft. */
  alternatives: string[];
}

export interface SmartReport {
  /** Estimated chance for our draft as it stands (0–100). */
  estimate: number;
  picks: SmartSuggestion<PickReason>[];
  bans: SmartSuggestion<BanReason>[];
  readings: BanReading[];
  simulations: number;
}

// ---------------------------------------------------------------------------------------

const at = (m: DraftMeta, id: string) => m.index.get(id)!;
const adv = (m: DraftMeta, a: number, b: number) => m.adv[a * m.size + b]!;
const syn = (m: DraftMeta, a: number, b: number) => m.syn[a * m.size + b]!;

/** Points hero h adds to `team` against `foes`. */
function marginal(m: DraftMeta, h: number, team: readonly number[], foes: readonly number[]): number {
  let v = m.base[h]!;
  for (const f of foes) v += adv(m, h, f);
  for (const t of team) v += syn(m, h, t);
  return v;
}

function edge(m: DraftMeta, ours: readonly number[], theirs: readonly number[]): number {
  let v = 0;
  ours.forEach((a, i) => {
    v += m.base[a]!;
    for (const b of theirs) v += adv(m, a, b);
    for (let j = i + 1; j < ours.length; j++) v += syn(m, a, ours[j]!);
  });
  theirs.forEach((a, i) => {
    v -= m.base[a]!;
    for (let j = i + 1; j < theirs.length; j++) v -= syn(m, a, theirs[j]!);
  });
  return v;
}

const toChance = (points: number) => 50 + Math.max(-MAX_EDGE, Math.min(MAX_EDGE, points * DAMPING));

interface Traits {
  front: Uint8Array;
  cc: Uint8Array;
  magic: Uint8Array;
  physical: Uint8Array;
}
const traitsCache = new WeakMap<DraftMeta, Traits>();
function traitsOf(m: DraftMeta): Traits {
  let t = traitsCache.get(m);
  if (!t) {
    const flag = (f: (h: Hero) => boolean) => Uint8Array.from(m.heroes, (h) => (f(h) ? 1 : 0));
    t = { front: flag(isFrontline), cc: flag(hasHardCc), magic: flag((h) => damageType(h) === 'magic'), physical: flag((h) => damageType(h) === 'physical') };
    traitsCache.set(m, t);
  }
  return t;
}

/** Holes of a finished five. */
function holes(t: Traits, team: readonly number[]): number {
  let front = 0;
  let cc = 0;
  let magic = 0;
  let physical = 0;
  for (const h of team) {
    front += t.front[h]!;
    cc += t.cc[h]!;
    magic += t.magic[h]!;
    physical += t.physical[h]!;
  }
  return (front ? 0 : HOLE.frontline) + (cc ? 0 : HOLE.cc) + (magic ? 0 : HOLE.magic) + (physical ? 0 : HOLE.physical);
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Heroes of a lane with running totals of how often they are picked, for weighted sampling. */
interface Pool {
  ids: number[];
  cumulative: number[];
}

function lanePools(m: DraftMeta, blocked: ReadonlySet<number>): Record<Lane, Pool> {
  const out = {} as Record<Lane, Pool>;
  for (const lane of DRAFT_LANES) {
    const pool: Pool = { ids: [], cumulative: [] };
    let sum = 0;
    m.heroes.forEach((h, i) => {
      if (blocked.has(i) || !h.lanes.includes(lane)) return;
      sum += (m.pick[i]! + 0.1 * m.ban[i]! + 0.0005) / h.lanes.length;
      pool.ids.push(i);
      pool.cumulative.push(sum);
    });
    out[lane] = pool;
  }
  return out;
}

function draw(pool: Pool, r: number): number | null {
  const n = pool.ids.length;
  if (!n) return null;
  const x = r * pool.cumulative[n - 1]!;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pool.cumulative[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return pool.ids[lo]!;
}

/** The lanes a team still has to fill; `lost` counts picks that ended up without a lane of their own. */
function openLanes(m: DraftMeta, team: readonly number[]): { open: Lane[]; lost: number } {
  const lanes = assignLanes(team.map((i) => m.heroes[i]!));
  const missing = DRAFT_LANES.filter((l) => !lanes[l]);
  const slots = TEAM_SIZE - team.length;
  return { open: missing.slice(0, slots), lost: Math.max(0, missing.length - slots) };
}

/** A sensible player looks at a few heroes he plays in that lane and takes the best one here. */
const CONSIDERED = 4;

function simulate(m: DraftMeta, ours: readonly number[], theirs: readonly number[], pools: Record<Lane, Pool>, runs: number, seed: number, from = 0): number {
  const t = traitsOf(m);
  const us = openLanes(m, ours);
  const them = openLanes(m, theirs);
  const lanePenalty = (them.lost - us.lost) * HOLE.lane;
  let total = 0;
  for (let run = from; run < from + runs; run++) {
    const next = rng(seed + run * 7919); // the same luck for every candidate, so they are compared fairly
    const a = [...ours];
    const b = [...theirs];
    const used = new Set<number>([...a, ...b]);
    const laneA = [...us.open];
    const laneB = [...them.open];
    while (laneA.length || laneB.length) {
      // The team with fewer heroes picks; ties go to a coin flip, as either side may be ahead.
      const mine = !laneB.length || (laneA.length > 0 && (a.length < b.length || (a.length === b.length && next() < 0.5)));
      const lanes = mine ? laneA : laneB;
      const team = mine ? a : b;
      const foes = mine ? b : a;
      const lane = lanes.splice(Math.floor(next() * lanes.length), 1)[0]!;
      let best = -1;
      let bestValue = -Infinity;
      for (let k = 0; k < CONSIDERED; k++) {
        const h = draw(pools[lane], next());
        if (h === null || used.has(h)) continue;
        const v = marginal(m, h, team, foes);
        if (v > bestValue) {
          best = h;
          bestValue = v;
        }
      }
      if (best < 0) continue;
      team.push(best);
      used.add(best);
    }
    total += toChance(edge(m, a, b) - holes(t, a) + holes(t, b) + lanePenalty);
  }
  return total;
}

// ---------------------------------------------------------------------------------------

const POSITIVE_FIRST: Record<PickReason['kind'], number> = {
  strong_against: 0,
  counters: 0,
  synergy: 1,
  fixes: 2,
  fills_lane: 3,
  contested: 4,
  win_rate: 4,
  meta: 5,
  weak_against: 6,
  countered_by: 6,
  rare: 5,
  lane_taken: 7,
};

const editorial = (points: number) => Math.min(100, Math.round((Math.abs(points) / 3) * 100));

function pickReasons(m: DraftMeta, h: number, ours: readonly number[], theirs: readonly number[], missing: ReadonlySet<Lane>, needs: readonly Weakness[]): PickReason[] {
  const hero = m.heroes[h]!;
  const out: PickReason[] = [];
  for (const e of [...theirs].sort((x, y) => Math.abs(adv(m, h, y)) - Math.abs(adv(m, h, x)))) {
    const v = adv(m, h, e);
    if (Math.abs(v) < NOTABLE) continue;
    const heroId = m.heroes[e]!.id;
    if (m.official[h * m.size + e]) out.push({ kind: v > 0 ? 'strong_against' : 'weak_against', heroId, points: Math.abs(v) });
    else out.push({ kind: v > 0 ? 'counters' : 'countered_by', heroId, effectiveness: editorial(v) });
  }
  for (const a of ours) {
    const v = syn(m, h, a);
    if (v >= NOTABLE) out.push({ kind: 'synergy', heroId: m.heroes[a]!.id, points: v });
  }
  for (const w of needs) if (FIXES[w](hero)) out.push({ kind: 'fixes', weakness: w });
  if (ours.length) {
    const lane = hero.lanes.find((l) => missing.has(l));
    out.push(lane ? { kind: 'fills_lane', lane } : { kind: 'lane_taken' });
  }
  if (m.ban[h]! >= CONTESTED_BAN) out.push({ kind: 'contested', rate: m.ban[h]! });
  if (m.base[h]! >= STRONG_BASE) out.push({ kind: 'win_rate', rate: m.win[h]! });
  if (m.base[h]! >= 1 && m.pick[h]! < RARE_PICK) out.push({ kind: 'rare', rate: m.pick[h]! });
  // Keep one warning visible: the screen shows the first four reasons.
  out.sort((a, b) => POSITIVE_FIRST[a.kind] - POSITIVE_FIRST[b.kind]);
  const bad = out.findIndex((r) => r.kind === 'weak_against' || r.kind === 'countered_by' || r.kind === 'lane_taken');
  if (bad > 3) out.splice(3, 0, ...out.splice(bad, 1));
  return out;
}

const scale = <R>(list: SmartSuggestion<R>[], limit: number, value: (s: SmartSuggestion<R>) => number): SmartSuggestion<R>[] => {
  const sorted = list.sort((a, b) => value(b) - value(a) || a.heroId.localeCompare(b.heroId)).slice(0, limit);
  if (!sorted.length) return sorted;
  const top = value(sorted[0]!);
  // 100 = best here; every win-rate point behind the leader costs 8.
  return sorted.map((s) => ({ ...s, score: Math.max(5, Math.round(100 - (top - value(s)) * 8)) }));
};

interface Candidate {
  h: number;
  reasons: PickReason[];
  total: number;
}

/** The heroes worth playing out, from a quick look at every free hero. */
function shortlist(m: DraftMeta, ours: number[], theirs: number[], blocked: ReadonlySet<number>): Candidate[] {
  if (ours.length >= TEAM_SIZE) return [];
  const team = analyzeTeam(ours.map((i) => m.heroes[i]!));
  const missing = new Set(team.missingLanes);
  const quick: { h: number; v: number }[] = [];
  m.heroes.forEach((hero, h) => {
    if (blocked.has(h)) return;
    let v = marginal(m, h, ours, theirs) + 2 * m.ban[h]!;
    if (ours.length) v += hero.lanes.some((l) => missing.has(l)) ? FILLS_LANE : -LANE_TAKEN;
    for (const w of team.weaknesses) if (FIXES[w](hero)) v += FIX_POINTS[w] ?? 0;
    quick.push({ h, v });
  });
  return quick
    .sort((a, b) => b.v - a.v)
    .slice(0, SHORTLIST)
    .map(({ h }) => ({ h, total: 0, reasons: pickReasons(m, h, ours, theirs, missing, team.weaknesses) }));
}

function suggestBans(m: DraftMeta, ours: number[], theirs: number[], blocked: ReadonlySet<number>, limit: number): SmartSuggestion<BanReason>[] {
  if (theirs.length >= TEAM_SIZE) return [];
  const missing = new Set(analyzeTeam(theirs.map((i) => m.heroes[i]!)).missingLanes);
  const list: (SmartSuggestion<BanReason> & { v: number })[] = [];
  m.heroes.forEach((hero, h) => {
    if (blocked.has(h)) return;
    const reasons: BanReason[] = [];
    // The best players' ban rate says how much a hero is feared beyond his win rate.
    let v = m.base[h]! * 0.6 + m.ban[h]! * 6;
    for (const a of [...ours].sort((x, y) => adv(m, h, y) - adv(m, h, x))) {
      const pts = adv(m, h, a);
      v += pts;
      if (pts < NOTABLE) continue;
      const heroId = m.heroes[a]!.id;
      reasons.push(m.official[h * m.size + a] ? { kind: 'hurts', heroId, points: pts } : { kind: 'threatens', heroId, effectiveness: editorial(pts) });
    }
    for (const e of theirs) {
      const pts = syn(m, h, e);
      v += pts;
      if (pts >= NOTABLE) reasons.push({ kind: 'combo', heroId: m.heroes[e]!.id, points: pts });
    }
    if (m.ban[h]! >= CONTESTED_BAN) reasons.push({ kind: 'contested', rate: m.ban[h]! });
    if (m.base[h]! >= STRONG_BASE) reasons.push({ kind: 'win_rate', rate: m.win[h]! });
    if (theirs.length) {
      const lane = hero.lanes.find((l) => missing.has(l));
      if (lane) reasons.push({ kind: 'enemy_needs_lane', lane });
      else v -= LANE_TAKEN; // they have no room for him
    }
    if (v > 1 && reasons.length) list.push({ heroId: hero.id, score: 0, estimate: null, reasons, v });
  });
  const value = new Map(list.map((s) => [s.heroId, s.v]));
  return scale<BanReason>(list.map(({ v: _v, ...s }) => s), limit, (s) => value.get(s.heroId)!);
}

/** Free heroes that share a lane with `banned`, best for this draft first; heroes of the same class are preferred. */
function replacements(m: DraftMeta, banned: number, ours: readonly number[], theirs: readonly number[], blocked: ReadonlySet<number>, open: ReadonlySet<Lane>, limit: number): string[] {
  const hero = m.heroes[banned]!;
  // Nothing to replace when his lanes are already filled on our team.
  const lanes = hero.lanes.filter((l) => open.has(l));
  return m.heroes
    .map((h, i) => ({ h, i }))
    .filter(({ h, i }) => !blocked.has(i) && h.lanes.some((l) => lanes.includes(l)))
    .map(({ h, i }) => ({
      id: h.id,
      v:
        marginal(m, i, ours, theirs) +
        (h.lanes[0] === lanes[0] ? 2 : 0) +
        2 * h.roles.filter((r) => hero.roles.includes(r)).length -
        Math.abs((h.ratings.control ?? 50) - (hero.ratings.control ?? 50)) * 0.03 -
        Math.abs((h.ratings.durability ?? 50) - (hero.ratings.durability ?? 50)) * 0.03,
    }))
    .sort((a, b) => b.v - a.v || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((x) => x.id);
}

function readBan(m: DraftMeta, banned: number, side: 'allies' | 'enemies', ours: number[], theirs: number[], blocked: ReadonlySet<number>): BanReading {
  const team = side === 'enemies' ? theirs : ours; // the team that spent the ban
  const other = side === 'enemies' ? ours : theirs;
  const motives: { motive: BanMotive; weight: number }[] = [];
  let guarded: number | null = null;
  let guardedBy = 0;
  for (const p of team) {
    const pts = adv(m, banned, p);
    if (pts < NOTABLE) continue;
    motives.push({ motive: { kind: 'protects', heroId: m.heroes[p]!.id, points: pts, official: m.official[banned * m.size + p] === 1 }, weight: 4 + pts });
    if (pts > guardedBy) [guarded, guardedBy] = [p, pts];
  }
  for (const o of other) {
    const pts = syn(m, banned, o);
    if (pts >= NOTABLE) motives.push({ motive: { kind: 'breaks_combo', heroId: m.heroes[o]!.id, points: pts }, weight: 3 + pts });
  }
  if (m.ban[banned]! >= CONTESTED_BAN) motives.push({ motive: { kind: 'meta_ban', rate: m.ban[banned]! }, weight: 2 + m.ban[banned]! * 8 });
  if (m.base[banned]! >= STRONG_BASE) motives.push({ motive: { kind: 'high_win', rate: m.win[banned]! }, weight: 2 + m.base[banned]! / 2 });
  if (other.length >= 3 && other.length < TEAM_SIZE) {
    const missing = analyzeTeam(other.map((i) => m.heroes[i]!)).missingLanes;
    const lane = m.heroes[banned]!.lanes.find((l) => missing.includes(l));
    if (lane) motives.push({ motive: { kind: 'denies_lane', lane }, weight: 2.5 });
  }
  motives.sort((a, b) => b.weight - a.weight);

  const open = new Set<Lane>(analyzeTeam(ours.map((i) => m.heroes[i]!)).missingLanes);
  let punish: BanReading['punish'] = null;
  if (side === 'enemies' && guarded !== null && ours.length < TEAM_SIZE) {
    const g = guarded;
    const answers = m.heroes
      .map((_, i) => i)
      .filter((i) => !blocked.has(i) && adv(m, i, g) >= NOTABLE && m.heroes[i]!.lanes.some((l) => open.has(l)))
      .sort((x, y) => adv(m, y, g) + marginal(m, y, ours, theirs) - adv(m, x, g) - marginal(m, x, ours, theirs))
      .slice(0, 3);
    if (answers.length) punish = { heroId: m.heroes[g]!.id, with: answers.map((i) => m.heroes[i]!.id) };
  }
  return {
    heroId: m.heroes[banned]!.id,
    side,
    motives: motives.length ? motives.slice(0, 4).map((x) => x.motive) : [{ kind: 'comfort' }],
    punish,
    alternatives: side === 'enemies' && ours.length < TEAM_SIZE ? replacements(m, banned, ours, theirs, blocked, open, 4) : [],
  };
}

/**
 * Thinks about one draft in slices, so a slow phone stays responsive: `think()` plays more drafts,
 * `report()` can be read at any time and gets steadier with every slice.
 */
export class DraftThinker {
  private readonly ours: number[];
  private readonly theirs: number[];
  private readonly pools: Record<Lane, Pool>;
  private readonly seed: number;
  private readonly candidates: Candidate[];
  private readonly bans: SmartSuggestion<BanReason>[];
  private readonly readings: BanReading[];
  private rounds = 0;
  private current = 0;

  constructor(private readonly m: DraftMeta, raw: DraftState) {
    const state = sanitizeDraft(raw, new Set(m.index.keys()));
    this.ours = state.allies.map((id) => at(m, id));
    this.theirs = state.enemies.map((id) => at(m, id));
    const bans = state.bans.map((id) => at(m, id));
    const enemyBans = state.enemyBans.map((id) => at(m, id));
    const blocked = new Set([...this.ours, ...this.theirs, ...bans, ...enemyBans]);
    this.seed = hash(JSON.stringify(state));
    this.pools = lanePools(m, blocked);
    this.candidates = shortlist(m, this.ours, this.theirs, blocked);
    this.bans = state.bans.length < MAX_BANS ? suggestBans(m, this.ours, this.theirs, blocked, SHORTLIST) : [];
    this.readings = [
      ...enemyBans.map((b) => readBan(m, b, 'enemies', this.ours, this.theirs, blocked)),
      ...bans.map((b) => readBan(m, b, 'allies', this.ours, this.theirs, blocked)),
    ];
  }

  /** Drafts played so far, over all candidates. */
  get played(): number {
    return this.rounds * Math.max(1, this.candidates.length);
  }

  /** Plays about `drafts` more finished drafts, shared equally between the candidates. */
  think(drafts: number): void {
    const runs = Math.max(1, Math.round(drafts / Math.max(1, this.candidates.length)));
    for (const c of this.candidates) c.total += simulate(this.m, [...this.ours, c.h], this.theirs, this.pools, runs, this.seed, this.rounds);
    this.current += simulate(this.m, this.ours, this.theirs, this.pools, runs, this.seed, this.rounds);
    this.rounds += runs;
  }

  report(limit = 6): SmartReport {
    const n = Math.max(1, this.rounds);
    const picks = scale(
      this.candidates.map((c) => ({ heroId: this.m.heroes[c.h]!.id, score: 0, estimate: Math.round((c.total / n) * 10) / 10, reasons: c.reasons })),
      limit,
      (s) => s.estimate!,
    );
    const empty = this.ours.length + this.theirs.length === 0;
    return {
      estimate: empty || !this.rounds ? 50 : Math.round(this.current / n),
      picks,
      bans: this.bans.slice(0, limit),
      readings: this.readings,
      simulations: this.played,
    };
  }
}

export function smartDraft(m: DraftMeta, state: DraftState, limit = 6, simulations = SIMULATIONS): SmartReport {
  const thinker = new DraftThinker(m, state);
  thinker.think(simulations);
  return thinker.report(limit);
}
