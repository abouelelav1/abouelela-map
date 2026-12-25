import type { Hero, Lane } from '@abouelela/shared';

import { assignLanes, sanitizeDraft, DRAFT_LANES, MAX_BANS, TEAM_SIZE, type DraftState } from './engine';
import type { DraftMeta } from './meta';
import { HERO_TRAITS, type Job, type Traits } from './traits';

/**
 * Draft advice from experience: what the team lacks, who works with whom, who answers their heroes, who
 * wins the lane and how the team is supposed to win. Win and ban rates only break ties
 * (at most STATS_CAP of 100 points).
 */

export type Need = 'front' | 'cc' | 'engage' | 'magic' | 'physical' | 'dps' | 'peel' | 'scaling';
/** How a team wins. */
export type WinPlan = 'wombo' | 'protect' | 'pick' | 'split' | 'poke' | 'dive' | 'front_to_back';
export type SynergyKind = 'setup' | 'follow' | 'guard' | 'guarded' | 'ride' | 'pick' | 'sustain';

export type Clause =
  | { kind: 'need'; need: Need }
  | { kind: 'protect'; ally: string; from: string }
  | { kind: 'lane'; lane: Lane }
  | { kind: 'lane_win' | 'counter' | 'lock_mobile' | 'reach' | 'tame_heal' | 'break_poke' | 'cleanse' | 'shred'; foe: string }
  | { kind: 'synergy'; how: SynergyKind; ally: string }
  | { kind: 'flex' }
  | { kind: 'opener'; job: Job };
export type Risk =
  | { kind: 'lane_taken' }
  | { kind: 'lane_lose' | 'countered' | 'gets_locked' | 'gets_dived'; foe: string }
  | { kind: 'all_damage'; type: 'physical' | 'magic' }
  | { kind: 'too_many_carries' };

export interface Synergy {
  heroId: string;
  how: SynergyKind;
}
export interface TacticalPick {
  heroId: string;
  /** The lane he would play. */
  lane: Lane | null;
  /** 0–100: how well he fits this draft. */
  score: number;
  /** Most important first. */
  clauses: Clause[];
  synergies: Synergy[];
  risk: Risk | null;
  /** Official numbers, for reference only. */
  stats: { win: number; ban: number };
}

export interface TeamBar {
  need: Need;
  /** 0–1 of what a full team should have. */
  value: number;
  ok: boolean;
}
export interface TeamRead {
  size: number;
  bars: TeamBar[];
  /** Missing jobs, most urgent first. */
  needs: Need[];
  /** Null until three heroes are in. */
  plan: { kind: WinPlan; keys: string[] } | null;
  /** Average peak: 1 early … 3 late; null when empty. */
  peak: number | null;
}
export interface LaneDuel {
  lane: Lane;
  ally: string;
  foe: string;
  /** Positive = our hero is ahead. */
  edge: -2 | -1 | 0 | 1 | 2;
}
export interface TacticalReport {
  picks: TacticalPick[];
  bans: TacticalPick[];
  ours: TeamRead;
  theirs: TeamRead;
  duels: LaneDuel[];
  /** −2 (they are far ahead) … 2 (we are), from fit, answers and lanes. */
  verdict: -2 | -1 | 0 | 1 | 2;
}

const NEED_POINTS: Record<Need, number> = { front: 15, cc: 11, engage: 9, magic: 11, physical: 11, dps: 7, peel: 6, scaling: 4 };
const NEED_ORDER = Object.keys(NEED_POINTS) as Need[];
const LANE_OPEN = 12;
const LANE_TAKEN = 30;
const STATS_CAP = 5;
const START = 38;

const fallback = (h: Hero): Traits => {
  // A hero added to the data before we wrote about him: a cautious guess from his class.
  const jobs = new Set<Job>();
  if (h.roles.includes('tank')) jobs.add('front').add('cc');
  if (h.roles.includes('support')) jobs.add('peel');
  if (h.roles.includes('marksman')) jobs.add('dps').add('carry');
  if (h.roles.includes('assassin')) jobs.add('dive').add('burst');
  if (h.roles.includes('mage')) jobs.add('burst');
  if (h.roles.includes('fighter')) jobs.add('dive');
  const magic = h.roles.includes('mage');
  const soft = h.roles.every((r) => r === 'tank' || r === 'support');
  return { damage: magic ? 'magic' : soft ? 'low' : 'physical', ranged: h.roles.includes('marksman') || magic, peak: 2, jobs };
};
export const traitsOf = (h: Hero): Traits => HERO_TRAITS.get(h.id) ?? fallback(h);

const has = (t: Traits, ...jobs: Job[]) => jobs.some((j) => t.jobs.has(j));
const control = (t: Traits) => (has(t, 'aoe') ? 1.5 : has(t, 'lock') ? 1.2 : has(t, 'cc') ? 0.7 : 0);

/** How much of each job the team has; 1 = enough for a full team. */
function supply(team: readonly Traits[]): Record<Need, number> {
  const sum = (f: (t: Traits) => number) => team.reduce((n, t) => n + f(t), 0);
  const carries = team.filter((t) => has(t, 'carry')).length;
  return {
    front: sum((t) => (has(t, 'front') ? (has(t, 'engage', 'peel') || t.damage === 'low' ? 1 : 0.65) : 0)),
    cc: sum(control) / 3,
    engage: sum((t) => (has(t, 'engage') ? 1 : has(t, 'lock') ? 0.5 : 0)),
    magic: sum((t) => (t.damage === 'magic' ? 1 : t.damage === 'mixed' ? 0.5 : 0)),
    physical: sum((t) => (t.damage === 'physical' ? 1 : t.damage === 'mixed' ? 0.5 : 0)),
    dps: sum((t) => (has(t, 'dps') ? 1 : 0)),
    // Only a team with somebody to protect needs protection.
    peel: carries ? sum((t) => (has(t, 'peel') ? 1 : 0)) : 1,
    scaling: sum((t) => (t.peak === 3 ? 1 : t.peak === 2 ? 0.3 : 0)),
  };
}

const PLAN_LIMIT = 3;
function planOf(ids: readonly string[], team: readonly Traits[]): { kind: WinPlan; keys: string[] } {
  const who = (...jobs: Job[]) => ids.filter((_, i) => has(team[i]!, ...jobs));
  const [aoe, splash, lock, burst, push, poke, dive, carry, peel] = [who('aoe'), who('splash'), who('lock'), who('burst'), who('push'), who('poke'), who('dive'), who('carry'), who('peel', 'front')];
  const uniq = (...lists: string[][]) => [...new Set(lists.flatMap((l) => l.slice(0, 2)))].slice(0, PLAN_LIMIT);
  const followers = splash.filter((id) => !(aoe.length === 1 && aoe[0] === id));
  const options: { kind: WinPlan; score: number; keys: string[] }[] = [
    { kind: 'wombo', score: aoe.length && followers.length ? 1.5 + Math.min(aoe.length, 2) + Math.min(followers.length, 2) * 0.7 : 0, keys: uniq(aoe, followers) },
    { kind: 'protect', score: carry.length && peel.length >= 2 ? 2 + peel.length * 0.6 : 0, keys: uniq(carry.slice(0, 1), peel) },
    { kind: 'pick', score: lock.length && burst.length ? lock.length * 0.9 + burst.length * 0.5 : 0, keys: uniq(lock, burst) },
    { kind: 'split', score: push.length ? push.length * 1.4 : 0, keys: uniq(push) },
    { kind: 'poke', score: poke.length >= 2 ? poke.length * 1.3 : 0, keys: uniq(poke) },
    { kind: 'dive', score: dive.length >= 2 ? dive.length * 0.95 : 0, keys: uniq(dive) },
    { kind: 'front_to_back', score: 1.8, keys: uniq(who('front'), who('dps')) },
  ];
  const best = options.reduce((a, b) => (b.score > a.score ? b : a));
  return { kind: best.kind, keys: best.keys };
}

export function readTeam(heroes: readonly Hero[]): TeamRead {
  const team = heroes.map(traitsOf);
  const have = supply(team);
  const left = TEAM_SIZE - team.length;
  const bars = NEED_ORDER.map((need) => ({ need, value: Math.min(1, have[need]), ok: have[need] >= 0.85 }));
  // With picks to come, only the holes that matter most are called missing.
  const needs = heroes.length ? bars.filter((b) => !b.ok && (left <= 2 || NEED_POINTS[b.need] >= 9)).map((b) => b.need) : [];
  return {
    size: heroes.length,
    bars,
    needs: needs.sort((a, b) => NEED_POINTS[b] * (1 - Math.min(1, have[b])) - NEED_POINTS[a] * (1 - Math.min(1, have[a]))),
    plan: heroes.length >= 3 ? planOf(heroes.map((h) => h.id), team) : null,
    peak: team.length ? team.reduce((n, t) => n + t.peak, 0) / team.length : null,
  };
}

/** What two heroes do for each other, from the side of `a`. The strongest link only. */
export function synergyOf(aHero: Hero, bHero: Hero): { how: SynergyKind; points: number } | null {
  const a = traitsOf(aHero);
  const b = traitsOf(bHero);
  if (aHero.id === 'angela' && has(b, 'dive') && b.damage !== 'low') return { how: 'guard', points: 6 };
  if (bHero.id === 'angela' && has(a, 'dive') && a.damage !== 'low') return { how: 'ride', points: 6 };
  if (has(a, 'aoe') && has(a, 'engage') && has(b, 'splash')) return { how: 'setup', points: 6 };
  if (has(b, 'aoe') && has(b, 'engage') && has(a, 'splash')) return { how: 'follow', points: 6 };
  if (has(a, 'peel') && has(b, 'carry')) return { how: 'guard', points: a.jobs.has('heal') ? 5 : 4.5 };
  if (has(b, 'peel') && has(a, 'carry')) return { how: 'guarded', points: b.jobs.has('heal') ? 5 : 4.5 };
  if ((has(a, 'lock') && has(b, 'burst') && !has(a, 'burst')) || (has(b, 'lock') && has(a, 'burst') && !has(b, 'burst'))) return { how: 'pick', points: 4 };
  if (has(a, 'heal') && has(b, 'front') && has(b, 'dps')) return { how: 'sustain', points: 3.5 };
  if (has(b, 'heal') && has(a, 'front') && has(a, 'dps')) return { how: 'sustain', points: 3.5 };
  return null;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const at = (m: DraftMeta, list: Float32Array, a: string, b: string) => {
  const i = m.index.get(a);
  const j = m.index.get(b);
  return i === undefined || j === undefined ? 0 : list[i * m.size + j]!;
};

interface Side {
  heroes: Hero[];
  traits: Traits[];
  have: Record<Need, number>;
  lanes: Partial<Record<Lane, string>>;
}
const side = (heroes: Hero[]): Side => {
  const traits = heroes.map(traitsOf);
  return { heroes, traits, have: supply(traits), lanes: assignLanes(heroes) };
};
const covered = (lanes: Partial<Record<Lane, string>>) => Object.keys(lanes).length;

function rate(m: DraftMeta, hero: Hero, ours: Side, theirs: Side): TacticalPick {
  const t = traitsOf(hero);
  const good: { c: Clause; v: number }[] = [];
  const bad: { r: Risk; v: number }[] = [];
  const filled = ours.heroes.length;

  // Lane: does the team still fit in five lanes with him?
  const lanes = assignLanes([...ours.heroes, hero]);
  const myLane = DRAFT_LANES.find((l) => lanes[l] === hero.id) ?? null;
  if (filled) {
    if (covered(lanes) > covered(ours.lanes) && myLane) good.push({ c: { kind: 'lane', lane: myLane }, v: LANE_OPEN });
    else bad.push({ r: { kind: 'lane_taken' }, v: LANE_TAKEN });
  } else if (hero.lanes.length > 1) good.push({ c: { kind: 'flex' }, v: 3 });

  // What the team lacks. Early on a hole can still be filled later, so it weighs less.
  const after = supply([...ours.traits, t]);
  const urgency = filled ? 0.45 + 0.55 * (filled / (TEAM_SIZE - 1)) : 0;
  for (const need of NEED_ORDER) {
    const gain = Math.min(1, after[need]) - Math.min(1, ours.have[need]);
    if (gain >= 0.2) good.push({ c: { kind: 'need', need }, v: NEED_POINTS[need] * gain * urgency });
  }
  if (!filled) {
    const job = (['engage', 'lock', 'aoe', 'peel', 'dps', 'burst'] as const).find((j) => t.jobs.has(j));
    if (job) good.push({ c: { kind: 'opener', job }, v: job === 'engage' || job === 'lock' ? 5 : 3 });
  }
  const damages = ours.traits.filter((x) => x.damage !== 'low');
  if (damages.length >= 3 && (t.damage === 'physical' || t.damage === 'magic') && damages.every((x) => x.damage === t.damage)) bad.push({ r: { kind: 'all_damage', type: t.damage }, v: 9 });
  if (has(t, 'carry') && ours.traits.filter((x) => has(x, 'carry')).length >= 2) bad.push({ r: { kind: 'too_many_carries' }, v: 7 });

  // Teammates. The official duo number confirms a link, it does not make one.
  const links = ours.heroes
    .map((ally) => ({ ally, link: synergyOf(hero, ally), extra: clamp(at(m, m.syn, hero.id, ally.id), 0, 3) * 0.5 }))
    .filter((x) => x.link)
    .map((x) => ({ id: x.ally.id, how: x.link!.how, v: x.link!.points + x.extra }))
    .sort((a, b) => b.v - a.v);
  links.slice(0, 3).forEach((s, i) => good.push({ c: { kind: 'synergy', how: s.how, ally: s.id }, v: s.v / (i + 1) }));

  // Their heroes.
  const foe = (test: (x: Traits) => boolean) => theirs.heroes.filter((_, i) => test(theirs.traits[i]!));
  const diver = foe((x) => has(x, 'dive') && has(x, 'burst', 'dps'))[0];
  const carry = ours.heroes.find((_, i) => has(ours.traits[i]!, 'carry'));
  if (diver && carry && has(t, 'peel', 'lock')) good.push({ c: { kind: 'protect', ally: carry.id, from: diver.id }, v: has(t, 'peel') ? 9 : 6 });
  const slippery = foe((x) => has(x, 'mobile'))[0];
  if (slippery && has(t, 'lock')) good.push({ c: { kind: 'lock_mobile', foe: slippery.id }, v: 5 });
  const fronts = foe((x) => has(x, 'front'));
  if (fronts.length >= 2 && has(t, 'shred')) good.push({ c: { kind: 'shred', foe: fronts[0]!.id }, v: 7 });
  const exposed = theirs.have.peel < 1 ? foe((x) => has(x, 'carry'))[0] : undefined;
  if (exposed && has(t, 'dive')) good.push({ c: { kind: 'reach', foe: exposed.id }, v: 5 });
  const healer = foe((x) => has(x, 'heal'))[0];
  if (healer && has(t, 'burst')) good.push({ c: { kind: 'tame_heal', foe: healer.id }, v: 3 });
  const pokers = foe((x) => has(x, 'poke'));
  if (pokers.length >= 2 && has(t, 'engage', 'dive')) good.push({ c: { kind: 'break_poke', foe: pokers[0]!.id }, v: 4 });
  const chains = foe((x) => has(x, 'aoe'));
  if (chains.length && has(t, 'cleanse')) good.push({ c: { kind: 'cleanse', foe: chains[0]!.id }, v: 4 + 3 * Math.min(2, chains.length) });
  const lockers = foe((x) => has(x, 'lock'));
  if (lockers.length >= 2 && has(t, 'dive', 'carry')) bad.push({ r: { kind: 'gets_locked', foe: lockers[0]!.id }, v: 5 });
  if (diver && has(t, 'carry') && ours.have.peel < 1) bad.push({ r: { kind: 'gets_dived', foe: diver.id }, v: 5 });

  // Known matchups; the hero he meets in lane counts more.
  const opposite = myLane ? theirs.lanes[myLane] : undefined;
  let duel = 0;
  for (const e of theirs.heroes) {
    const inLane = e.id === opposite;
    const v = clamp(at(m, m.adv, hero.id, e.id), -3, 3) * (inLane ? 2.4 : 1.6);
    if (Math.abs(v) < 2) continue;
    duel += v;
    if (v > 0) good.push({ c: { kind: inLane ? 'lane_win' : 'counter', foe: e.id }, v });
    else bad.push({ r: { kind: inLane ? 'lane_lose' : 'countered', foe: e.id }, v: -v });
  }

  const i = m.index.get(hero.id);
  const stats = { win: i === undefined ? 0.5 : m.win[i]!, ban: i === undefined ? 0 : m.ban[i]! };
  const tie = i === undefined ? 0 : clamp(m.base[i]! + 4 * m.ban[i]!, -STATS_CAP, STATS_CAP);

  // One matchup is a reason, five of them are not five reasons.
  const matchups = clamp(duel, -10, 10);
  const other = (list: { v: number; k: string }[]) => list.filter((x) => !['lane_win', 'counter', 'lane_lose', 'countered'].includes(x.k)).reduce((n, x) => n + x.v, 0);
  const total = START + other(good.map((x) => ({ v: x.v, k: x.c.kind }))) - other(bad.map((x) => ({ v: x.v, k: x.r.kind }))) + matchups + tie;

  good.sort((a, b) => b.v - a.v);
  bad.sort((a, b) => b.v - a.v);
  return {
    heroId: hero.id,
    lane: myLane,
    score: clamp(Math.round(total), 5, 99),
    clauses: good.filter((x) => x.v > 0.5 && !(x.c.kind === 'need' && x.c.need === 'peel' && good.some((y) => y.c.kind === 'protect'))).map((x) => x.c),
    synergies: links.slice(0, 3).map(({ id, how }) => ({ heroId: id, how })),
    risk: bad[0]?.r ?? null,
    stats,
  };
}

const order = (a: TacticalPick, b: TacticalPick) => b.score - a.score || b.stats.win - a.stats.win || a.heroId.localeCompare(b.heroId);

/** While several lanes are open, one lane may not fill the whole list. */
const PER_LANE = 3;
function varied(list: TacticalPick[], limit: number, open: number): TacticalPick[] {
  if (open < 2) return list.slice(0, limit);
  const count = new Map<Lane | null, number>();
  const kept = list.filter((p) => {
    const n = count.get(p.lane) ?? 0;
    count.set(p.lane, n + 1);
    return n < PER_LANE;
  });
  return kept.slice(0, limit);
}

/**
 * Several cards can share their two strongest points. A later one then leads with its next point, so the
 * player reads what is different about each hero.
 */
function distinct(list: TacticalPick[]): TacticalPick[] {
  const seen = new Set<string>();
  const key = (a: Clause, b: Clause | undefined) => [a, b].map((c) => JSON.stringify(c ?? null)).sort().join();
  return list.map((p) => {
    const lane = p.clauses.filter((c) => c.kind === 'lane');
    const rest = p.clauses.filter((c) => c.kind !== 'lane');
    if (rest.length > 1) {
      const at = rest.findIndex((c, i) => i > 0 && i < 5 && !seen.has(key(rest[0]!, c)));
      if (at > 1) rest.splice(1, 0, ...rest.splice(at, 1));
      seen.add(key(rest[0]!, rest[1]));
    }
    return { ...p, clauses: [...rest, ...lane] };
  });
}

/** A high ban rate says good players fear him whatever the draft. */
const BAN_FEAR = 14;

export function readDraft(m: DraftMeta, raw: DraftState, limit = 6): TacticalReport {
  const byId = new Map(m.heroes.map((h) => [h.id, h]));
  const state = sanitizeDraft(raw, new Set(byId.keys()));
  const ours = side(state.allies.map((id) => byId.get(id)!));
  const theirs = side(state.enemies.map((id) => byId.get(id)!));
  const taken = new Set([...state.allies, ...state.enemies, ...state.bans, ...state.enemyBans]);
  const free = m.heroes.filter((h) => !taken.has(h.id));

  const picks = ours.heroes.length < TEAM_SIZE ? free.map((h) => rate(m, h, ours, theirs)).sort(order) : [];
  // The best ban is the hero that would help them most.
  const bans =
    state.bans.length < MAX_BANS && theirs.heroes.length < TEAM_SIZE
      ? free
          .map((h) => rate(m, h, theirs, ours))
          .map((p) => ({ ...p, score: clamp(Math.round(p.score + p.stats.ban * BAN_FEAR), 5, 99) }))
          .sort(order)
      : [];

  const duels: LaneDuel[] = DRAFT_LANES.flatMap((lane) => {
    const ally = ours.lanes[lane];
    const foe = theirs.lanes[lane];
    if (!ally || !foe) return [];
    const v = at(m, m.adv, ally, foe);
    return [{ lane, ally, foe, edge: (Math.abs(v) < 0.8 ? 0 : Math.sign(v) * (Math.abs(v) >= 2.5 ? 2 : 1)) as LaneDuel['edge'] }];
  });

  const a = readTeam(ours.heroes);
  const b = readTeam(theirs.heroes);
  const open = (s: Side) => DRAFT_LANES.length - covered(s.lanes);
  return { picks: distinct(varied(picks, limit, open(ours))), bans: distinct(varied(bans, limit, open(theirs))), ours: a, theirs: b, duels, verdict: verdict(m, ours, theirs, a, b) };
}

function verdict(m: DraftMeta, ours: Side, theirs: Side, a: TeamRead, b: TeamRead): TacticalReport['verdict'] {
  if (ours.heroes.length < 3 || theirs.heroes.length < 3) return 0;
  const holes = (t: TeamRead) => t.bars.reduce((n, x) => n + (1 - x.value) * NEED_POINTS[x.need], 0);
  const bonds = (s: Side) => s.heroes.reduce((n, h, i) => n + s.heroes.slice(i + 1).reduce((k, o) => k + (synergyOf(h, o)?.points ?? 0), 0), 0) / s.heroes.length;
  let duel = 0;
  for (const x of ours.heroes) for (const y of theirs.heroes) duel += clamp(at(m, m.adv, x.id, y.id), -3, 3);
  const total = holes(b) - holes(a) + (bonds(ours) - bonds(theirs)) + duel;
  return total > 22 ? 2 : total > 7 ? 1 : total < -22 ? -2 : total < -7 ? -1 : 0;
}
