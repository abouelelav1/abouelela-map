/**
 * Retribution trainer rules. Pure and deterministic: a round depends only on the level, the seed and
 * the moments the player pressed, so a server can replay it later.
 *
 * Real numbers (patch 2.2.38): Retribution deals 1,000 + 200 per full match minute; Turtle and Lord
 * health follow the published values per minute. Team damage, the hero skill and the enemy jungler's
 * reactions are ours, chosen so each level is hard but fair.
 */
export const RETRI_PATCH = '2.2.38';
export const ROUNDS = 3;
/** Rounds to secure before the next level opens. */
export const WINS_TO_PASS = 2;
/** The skill lands this long after it is pressed. */
export const SKILL_CAST = 250;

export const retriDamage = (minute: number) => 1000 + 200 * Math.floor(minute);

export type MonsterKind = 'turtle' | 'lord';
export function monsterHp(kind: MonsterKind, minute: number): number {
  return Math.round(kind === 'turtle' ? 9764 + 1120.6 * (minute - 2) : 31742 + 2242 * (minute - 8));
}

export interface RetriLevel {
  id: number;
  name: string;
  tip: string;
  monster: MonsterKind;
  minute: number;
  /** Team damage per second. */
  dps: number;
  /** Chance that a hit is a burst (three times as big). */
  burst: number;
  /** Shows the line where Retribution kills. */
  line: boolean;
  /** Shows the health as a number. */
  numbers: boolean;
  /** Share of the Retribution damage that the player's skill deals; 0 = no skill in this level. */
  skill: number;
  /** Enemy jungler: how long he needs after the monster drops into his range, and his own skill share. */
  enemy: { min: number; max: number; skill: number } | null;
}

export const RETRI_LEVELS: RetriLevel[] = [
  { id: 1, name: 'أول تيرتل', tip: 'اضغط الريتري أول ما الشريط يعدّي الخط الأصفر. مفيش خصم هنا، اتعلم التوقيت.', monster: 'turtle', minute: 2, dps: 900, burst: 0, line: true, numbers: true, skill: 0, enemy: null },
  { id: 2, name: 'الجانجلر وصل', tip: 'خصمك واقف معاك ومعاه ريتري. لو اتأخرت هياخدها.', monster: 'turtle', minute: 2, dps: 1000, burst: 0, line: true, numbers: true, skill: 0, enemy: { min: 850, max: 1100, skill: 0 } },
  { id: 3, name: 'ضرب مفاجئ', tip: 'فريقك بيضرب ضربات كبيرة فجأة. ماتبصش على السرعة، بص على الخط.', monster: 'turtle', minute: 4, dps: 1300, burst: 0.12, line: true, numbers: true, skill: 0, enemy: { min: 700, max: 950, skill: 0 } },
  { id: 4, name: 'مهارة وبعدها ريتري', tip: 'مهارتك بتنزّل دم قبل الريتري. اضغطها والدم فوق الخط بشوية، وبعدها الريتري على طول.', monster: 'turtle', minute: 4, dps: 1200, burst: 0.08, line: true, numbers: true, skill: 0.6, enemy: { min: 420, max: 600, skill: 0 } },
  { id: 5, name: 'من غير خط', tip: 'الخط اختفى زي الجيم بالظبط. احفظ رقم الريتري وقارنه بدم الوحش.', monster: 'turtle', minute: 6, dps: 1400, burst: 0.1, line: false, numbers: true, skill: 0.6, enemy: { min: 500, max: 700, skill: 0 } },
  { id: 6, name: 'أول لورد', tip: 'دم اللورد أكبر بكتير، فالجزء اللي بتخطفه رفيع. استنى آخر الشريط.', monster: 'lord', minute: 8, dps: 2600, burst: 0.1, line: true, numbers: true, skill: 0.6, enemy: { min: 450, max: 650, skill: 0 } },
  { id: 7, name: 'عد الخانات', tip: 'مفيش أرقام. كل خانة في الشريط 2000 دم، عدّهم.', monster: 'lord', minute: 10, dps: 2800, burst: 0.12, line: false, numbers: false, skill: 0.6, enemy: { min: 450, max: 650, skill: 0 } },
  { id: 8, name: 'خصمك معاه كومبو', tip: 'هو كمان هيضرب مهارة قبل الريتري. لازم تسبقه، ابدأ بمهارتك بدري.', monster: 'lord', minute: 12, dps: 2800, burst: 0.12, line: true, numbers: true, skill: 0.7, enemy: { min: 420, max: 600, skill: 0.3 } },
  { id: 9, name: 'قتال على اللورد', tip: 'الفريقين بيضربوا مع بعض والدم بينزل بسرعة. ركّز على آخر خانتين.', monster: 'lord', minute: 14, dps: 3200, burst: 0.14, line: false, numbers: true, skill: 0.7, enemy: { min: 380, max: 540, skill: 0.3 } },
  { id: 10, name: 'خطف آخر الجيم', tip: 'لورد الدقيقة 18، من غير خط ولا أرقام، وخصم محترف. دي بتكسب الجيم.', monster: 'lord', minute: 18, dps: 3700, burst: 0.14, line: false, numbers: false, skill: 0.7, enemy: { min: 320, max: 460, skill: 0.35 } },
];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Round {
  level: RetriLevel;
  maxHp: number;
  startHp: number;
  retri: number;
  skill: number;
  blows: { at: number; dmg: number }[];
  /** Time the enemy needs once the monster is in his range; null = no enemy. */
  enemyDelay: number | null;
  /** Monster health at which the enemy can finish it. */
  enemyRange: number;
}

export function createRound(level: RetriLevel, seed: number): Round {
  const rand = rng(seed);
  const maxHp = monsterHp(level.monster, level.minute);
  const retri = retriDamage(level.minute);
  // The fight is joined with 5 to 8 seconds left before the monster is in range.
  const startHp = Math.min(maxHp, Math.round(retri + level.dps * (5 + rand() * 3)));
  const blows: Round['blows'] = [];
  let at = 700;
  for (let hp = startHp; hp > 0; ) {
    const gap = 110 + rand() * 160;
    at += Math.round(gap);
    // Bursts make some hits bigger; the average stays at `dps`.
    const size = rand() < level.burst ? 3 : (1 - 3 * level.burst) / (1 - level.burst);
    const dmg = Math.max(1, Math.round((level.dps * gap * size * (0.7 + rand() * 0.6)) / 1000));
    blows.push({ at, dmg });
    hp -= dmg;
  }
  const e = level.enemy;
  return {
    level,
    maxHp,
    startHp,
    retri,
    skill: Math.round(retri * level.skill),
    blows,
    enemyDelay: e ? Math.round(e.min + rand() * (e.max - e.min)) : null,
    enemyRange: Math.round(retri * (1 + (e?.skill ?? 0))),
  };
}

export interface Presses {
  skillAt: number | null;
  retriAt: number | null;
}

/** won = yours; stolen = the enemy took it; early = you wasted Retribution; late = it died to normal hits. */
export type Outcome = 'won' | 'stolen' | 'early' | 'late';
export interface RoundState {
  hp: number;
  outcome: Outcome | null;
  /** When the round was decided. */
  endAt: number | null;
  /** When the monster first came into your range (with the skill, if it landed). */
  openAt: number | null;
}

/** State of a round at time `t`. */
export function roundAt(round: Round, presses: Presses, t: number): RoundState {
  type Event = { at: number; kind: 'blow' | 'skill' | 'retri' | 'enemy'; dmg: number };
  const events: Event[] = round.blows.map((b) => ({ at: b.at, kind: 'blow', dmg: b.dmg }));
  if (presses.skillAt !== null && round.skill > 0) events.push({ at: presses.skillAt + SKILL_CAST, kind: 'skill', dmg: round.skill });
  if (presses.retriAt !== null) events.push({ at: presses.retriAt, kind: 'retri', dmg: round.retri });
  events.sort((a, b) => a.at - b.at);

  let hp = round.startHp;
  let openAt: number | null = hp <= round.retri ? 0 : null;
  let enemyAt: number | null = null;
  let wasted = false;
  const end = (outcome: Outcome, at: number): RoundState => ({ hp: 0, outcome: wasted ? 'early' : outcome, endAt: at, openAt });

  for (const e of events) {
    if (enemyAt !== null && enemyAt < e.at && enemyAt <= t) return end('stolen', enemyAt);
    if (e.at > t) break;
    if (e.kind === 'retri') {
      if (hp <= e.dmg) return end('won', e.at);
      wasted = true;
    }
    hp -= e.dmg;
    // A skill that finishes the monster by itself counts as a last hit that anyone could have had.
    if (hp <= 0) return end('late', e.at);
    if (openAt === null && hp <= round.retri) openAt = e.at;
    if (enemyAt === null && round.enemyDelay !== null && hp <= round.enemyRange) enemyAt = e.at + round.enemyDelay;
  }
  if (enemyAt !== null && enemyAt <= t) return end('stolen', enemyAt);
  return { hp, outcome: null, endAt: null, openAt };
}

export interface RoundResult {
  outcome: Outcome;
  /** Milliseconds between "in range" and the press; only when won. */
  reaction: number | null;
  /** The skill brought the monster into range. */
  combo: boolean;
  points: number;
}

export function scoreRound(round: Round, presses: Presses): RoundResult {
  const s = roundAt(round, presses, Number.MAX_SAFE_INTEGER);
  const outcome = s.outcome ?? 'late';
  if (outcome !== 'won' || presses.retriAt === null) return { outcome, reaction: null, combo: false, points: 0 };
  const reaction = Math.max(0, presses.retriAt - (s.openAt ?? presses.retriAt));
  const without = presses.skillAt === null ? null : roundAt(round, { skillAt: null, retriAt: null }, presses.retriAt);
  const combo = without !== null && without.outcome === null && without.hp > round.retri;
  return { outcome, reaction, combo, points: 100 + Math.max(0, Math.round((700 - reaction) / 7)) + (combo ? 50 : 0) };
}

/** 0 = not passed; 1 = two rounds; 2 = all three; 3 = all three, each pressed within 350 ms. */
export function stars(results: readonly RoundResult[]): 0 | 1 | 2 | 3 {
  const won = results.filter((r) => r.outcome === 'won');
  if (won.length < WINS_TO_PASS) return 0;
  if (won.length < ROUNDS) return 1;
  return won.every((r) => (r.reaction ?? Infinity) <= 350) ? 3 : 2;
}

export type RetriProgress = Record<number, { stars: number; points: number }>;

export function parseRetriProgress(raw: unknown): RetriProgress {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: RetriProgress = {};
  for (const l of RETRI_LEVELS) {
    const v = (raw as Record<string, unknown>)[l.id] as { stars?: unknown; points?: unknown } | undefined;
    if (v && typeof v.stars === 'number' && v.stars >= 1 && v.stars <= 3 && typeof v.points === 'number' && v.points >= 0) out[l.id] = { stars: Math.floor(v.stars), points: Math.round(v.points) };
  }
  return out;
}

export function withResult(progress: RetriProgress, levelId: number, results: readonly RoundResult[]): RetriProgress {
  const s = stars(results);
  if (s === 0) return progress;
  const old = progress[levelId];
  const points = results.reduce((a, r) => a + r.points, 0);
  return { ...progress, [levelId]: { stars: Math.max(old?.stars ?? 0, s), points: Math.max(old?.points ?? 0, points) } };
}

export const isOpen = (progress: RetriProgress, levelId: number) => levelId === 1 || Boolean(progress[levelId - 1]);
export const totalStars = (progress: RetriProgress) => Object.values(progress).reduce((a, p) => a + p.stars, 0);
