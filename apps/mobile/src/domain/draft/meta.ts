import type { Hero, HeroCounter } from '@abouelela/shared';

import type { OfficialHeroStats } from '../official/stats';
import { DRAFT_SNAPSHOT, DRAFT_SNAPSHOT_AT } from './snapshot';

/**
 * What the draft assistant knows about the current meta: official win / pick / ban rates and
 * head-to-head and teammate win-rate gains, turned into arrays the simulator can read quickly.
 *
 * Rates come from Mythical Glory+ (7 days): the strongest players, whose picks and bans matter most.
 * Matchups come from all ranks (30 days): in Mythical Glory+ a single pair of heroes meets so rarely
 * that its number is mostly noise.
 */
export const RATE_RANK = 9;
export const RATE_DAYS = 7;
export const MATCHUP_RANK = 101;
export const MATCHUP_DAYS = 30;

export interface StatPair {
  slug: string;
  /** Win-rate change, always positive (0.03 = 3 points). */
  delta: number;
}

export interface DraftStatRow {
  slug: string;
  winRate: number;
  pickRate: number;
  banRate: number;
  beats: StatPair[];
  losesTo: StatPair[];
  mates: StatPair[];
}

export interface DraftStats {
  rows: DraftStatRow[];
  syncedAt: string;
}

export interface DraftMeta {
  heroes: readonly Hero[];
  index: ReadonlyMap<string, number>;
  size: number;
  win: Float32Array;
  pick: Float32Array;
  ban: Float32Array;
  /** Win-rate points above 50 that we credit to the hero, shrunk when few people play him. */
  base: Float32Array;
  /** adv[a * size + b]: points hero a gains when b is on the other team (antisymmetric). */
  adv: Float32Array;
  /** 1 where adv is an official number, 0 where it is our own counter table. */
  official: Uint8Array;
  /** syn[a * size + b]: points gained when both play on the same team (symmetric). */
  syn: Float32Array;
  syncedAt: string;
}

const pairs = (raw: string, slugById: ReadonlyMap<string, string>): StatPair[] =>
  raw
    .split(',')
    .filter(Boolean)
    .map((p) => {
      const [id, d] = p.split(':');
      return { slug: slugById.get(id ?? '') ?? '', delta: Number(d) / 1000 };
    })
    .filter((p) => p.slug && p.delta > 0);

/** Reads the bundled copy (see snapshot.ts for the line format). */
export function parseSnapshot(text: string = DRAFT_SNAPSHOT, syncedAt: string = DRAFT_SNAPSHOT_AT): DraftStats {
  const lines = text.trim().split('\n').map((l) => l.split('|'));
  const heads = lines.map((l) => l[0]!.split(' '));
  const slugById = new Map(heads.map((h) => [h[0]!, h[1]!]));
  return {
    syncedAt,
    rows: lines.map((l, i) => ({
      slug: heads[i]![1]!,
      winRate: Number(heads[i]![2]) / 1000,
      pickRate: Number(heads[i]![3]) / 10000,
      banRate: Number(heads[i]![4]) / 1000,
      beats: pairs(l[1] ?? '', slugById),
      losesTo: pairs(l[2] ?? '', slugById),
      mates: pairs(l[3] ?? '', slugById),
    })),
  };
}

/** Joins the two live queries (rates from the top rank, matchups from all ranks). */
export function mergeOfficialStats(rates: readonly OfficialHeroStats[], matchups: readonly OfficialHeroStats[]): DraftStats {
  const bySlug = new Map(matchups.map((m) => [m.slug, m]));
  const take = (list: readonly { slug: string | null; delta: number }[] | undefined, sign: 1 | -1): StatPair[] =>
    (list ?? []).filter((p) => p.slug && p.delta * sign > 0).map((p) => ({ slug: p.slug!, delta: p.delta * sign }));
  return {
    syncedAt: rates.reduce((max, r) => (r.syncedAt > max ? r.syncedAt : max), ''),
    rows: rates
      .filter((r) => r.winRate !== null)
      .map((r) => {
        const m = bySlug.get(r.slug);
        return {
          slug: r.slug,
          winRate: r.winRate!,
          pickRate: r.pickRate ?? 0,
          banRate: r.banRate ?? 0,
          beats: take(m?.countersTop, 1),
          losesTo: take(m?.countersBottom, -1),
          mates: take(m?.teammatesTop, 1),
        };
      }),
  };
}

/** A hero played in 1% of matches keeps half of his win-rate edge; rarer heroes keep less. */
const PICK_TRUST = 0.01;
/** 100 effectiveness in our counter table ≈ 3 win-rate points (its reference rows: 81 ↔ +3.1%). */
const EFFECTIVENESS_POINTS = 0.03;

/** Bigger duo gains come from a few practised pairs, not from the heroes. */
const MAX_DUO = 6;
/** Two heroes who only play the same lane do not make a normal team; their duo number is ignored. */
const sameOnlyLane = (a: Hero, b: Hero) => a.lanes.length === 1 && b.lanes.length === 1 && a.lanes[0] === b.lanes[0];

export function buildDraftMeta(heroes: readonly Hero[], counters: readonly HeroCounter[], stats: DraftStats): DraftMeta {
  const size = heroes.length;
  const index = new Map(heroes.map((h, i) => [h.id, i]));
  const meta = {
    win: new Float32Array(size).fill(0.5),
    pick: new Float32Array(size),
    ban: new Float32Array(size),
    base: new Float32Array(size),
    adv: new Float32Array(size * size),
    official: new Uint8Array(size * size),
    syn: new Float32Array(size * size),
  };

  for (const c of counters) {
    const target = index.get(c.heroId);
    const counter = index.get(c.counterHeroId);
    if (target === undefined || counter === undefined || target === counter) continue;
    const pts = c.effectiveness * EFFECTIVENESS_POINTS;
    meta.adv[counter * size + target]! += pts;
    meta.adv[target * size + counter]! -= pts;
  }

  const setAdv = (a: number, b: number, pts: number) => {
    meta.adv[a * size + b] = pts;
    meta.adv[b * size + a] = -pts;
    meta.official[a * size + b] = 1;
    meta.official[b * size + a] = 1;
  };
  for (const r of stats.rows) {
    const i = index.get(r.slug);
    if (i === undefined) continue;
    meta.win[i] = r.winRate;
    meta.pick[i] = r.pickRate;
    meta.ban[i] = r.banRate;
    meta.base[i] = (r.winRate - 0.5) * 100 * (r.pickRate / (r.pickRate + PICK_TRUST));
    for (const p of r.beats) {
      const j = index.get(p.slug);
      if (j !== undefined && j !== i) setAdv(i, j, p.delta * 100);
    }
    for (const p of r.losesTo) {
      const j = index.get(p.slug);
      if (j !== undefined && j !== i) setAdv(j, i, p.delta * 100);
    }
    for (const p of r.mates) {
      const j = index.get(p.slug);
      if (j === undefined || j === i || sameOnlyLane(heroes[i]!, heroes[j]!)) continue;
      const pts = Math.max(Math.min(MAX_DUO, p.delta * 100), meta.syn[i * size + j]!);
      meta.syn[i * size + j] = pts;
      meta.syn[j * size + i] = pts;
    }
  }
  return { heroes, index, size, ...meta, syncedAt: stats.syncedAt };
}
