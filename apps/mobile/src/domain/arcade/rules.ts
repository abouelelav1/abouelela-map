import type { HeroCounter, HeroRole } from '@abouelela/shared';

export const ARCADE_GAMES = ['shadow', 'counter', 'skill', 'item', 'reaction', 'memory'] as const;
export type ArcadeGame = (typeof ARCADE_GAMES)[number];
/** Ten timed questions with a few choices. */
export type QuizKind = 'shadow' | 'counter' | 'skill' | 'item';
export const isQuiz = (g: ArcadeGame): g is QuizKind => g !== 'reaction' && g !== 'memory';
export const isArcadeGame = (v: unknown): v is ArcadeGame => ARCADE_GAMES.some((g) => g === v);

export const GAME_INFO: Record<ArcadeGame, { ar: string; en: string; subAr: string; subEn: string; rulesAr: string[]; rulesEn: string[] }> = {
  shadow: {
    ar: 'خمن البطل من الظل', en: 'Guess the shadow', subAr: '10 أبطال، 12 ثانية لكل واحد', subEn: '10 heroes, 12 seconds each',
    rulesAr: ['شوف ظل البطل واختار اسمه من 4.', 'عندك 12 ثانية لكل ظل.', 'كل إجابة صح بتزود جايزتك.'],
    rulesEn: ['Look at the shadow and pick the name out of 4.', '12 seconds for each shadow.', 'Every right answer adds to your prize.'],
  },
  counter: {
    ar: 'تحدي الكاونتر السريع', en: 'Speed counter', subAr: 'اختار البطل المضاد في 10 ثواني', subEn: 'Pick the counter in 10 seconds',
    rulesAr: ['هيظهرلك بطل خصم و3 اختيارات.', 'اختار اللي بيكسبه حسب الأرقام الرسمية، في 10 ثواني.', 'الاختيارين التانيين الخصم بيكسبهم.'],
    rulesEn: ['You see an enemy hero and 3 choices.', 'Pick the one that beats it in official numbers, within 10 seconds.', 'The enemy beats the other two.'],
  },
  skill: {
    ar: 'اختبار المهارات', en: 'Skill quiz', subAr: '10 مهارات، 15 ثانية لكل واحدة', subEn: '10 skills, 15 seconds each',
    rulesAr: ['هتشوف صورة مهارة ووصفها من غير اسم البطل.', 'اختار البطل صاحبها من 4، في 15 ثانية.', 'الاختيارات غالباً من نفس الدور، فركز.'],
    rulesEn: ['You see a skill and what it does, without the hero.', 'Pick its owner out of 4 within 15 seconds.', 'The choices are usually from the same role, so look closely.'],
  },
  item: {
    ar: 'خمن الأيتم من الباسيف', en: 'Guess the item', subAr: '10 أيتمز، 15 ثانية لكل واحد', subEn: '10 items, 15 seconds each',
    rulesAr: ['اقرا الباسيف واختار الأيتم الصح من 4.', 'عندك 15 ثانية لكل سؤال.', 'الاختيارات غالباً من نفس النوع: هجوم، ماجيك، أو دفاع.'],
    rulesEn: ['Read the passive and pick the right item out of 4.', '15 seconds for each question.', 'The choices are usually of the same kind: attack, magic or defense.'],
  },
  reaction: {
    ar: 'تحدي سرعة رد الفعل', en: 'Reaction tap', subAr: 'اختبر سرعة إيدك بالمللي ثانية', subEn: 'Test your hand in milliseconds',
    rulesAr: ['استنى لحد ما الشاشة تبقى خضرا، وبعدها دوس بسرعة.', '5 محاولات، والنتيجة هي المتوسط.', 'لو دست بدري المحاولة بتتعاد.'],
    rulesEn: ['Wait for green, then tap as fast as you can.', '5 tries; your result is the average.', 'Tapping early repeats the try.'],
  },
  memory: {
    ar: 'ذاكرة البطاقات', en: 'Memory match', subAr: 'طابق البطاقات في أسرع وقت', subEn: 'Match the cards as fast as you can',
    rulesAr: ['اقلب بطاقتين ولاقي كل بطل أو أيتم وتوأمه.', '8 أزواج، والوقت شغال.', 'أقل من 45 ثانية = الجايزة كاملة.'],
    rulesEn: ['Flip two cards and find each hero or item and its twin.', '8 pairs, against the clock.', 'Under 45 seconds pays the full prize.'],
  },
};

export interface Question {
  /** Position in the round the server made. */
  index: number;
  /** What is asked about: a hero, a skill (`layla-s1`) or an item. */
  subject: string;
  answer: string;
  options: string[];
  /** Win-rate difference of the counter; null in practice. */
  delta: number | null;
}
export const QUESTIONS_PER_ROUND = 10;
export const REACTION_TRIES = 5;
export const MEMORY_PAIRS = 8;
export const SECONDS: Record<QuizKind, number> = { shadow: 12, counter: 10, skill: 15, item: 15 };

export interface GameStatus {
  slug: ArcadeGame;
  active: boolean;
  coinsMax: number;
  xpMax: number;
  coins: number;
  bestMs: number | null;
}
export type PrizeKind = 'coins' | 'xp' | 'piece';
export interface WheelSlice {
  kind: PrizeKind;
  amount: number;
  weight: number;
}
export interface ArcadeStatus {
  games: Record<ArcadeGame, GameStatus | null>;
  wheel: WheelSlice[];
  rounds: number;
  roundsNeeded: number;
  spun: boolean;
  chestOpened: boolean;
  streak: number;
  xpBonus: number;
}
export interface Prize {
  kind: PrizeKind;
  amount: number;
  name: { ar: string; en: string } | null;
}

type Row = Record<string, unknown>;
const obj = (v: unknown): Row => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Row) : {});
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const kindOf = (v: unknown): PrizeKind | null => (v === 'coins' || v === 'xp' || v === 'piece' ? v : null);

export function parseStatus(raw: unknown): ArcadeStatus {
  const o = obj(raw);
  const games: ArcadeStatus['games'] = { shadow: null, counter: null, skill: null, item: null, reaction: null, memory: null };
  for (const item of list(o.games)) {
    const g = obj(item);
    if (!isArcadeGame(g.slug)) continue;
    games[g.slug] = { slug: g.slug, active: g.active === true, coinsMax: num(g.coins_max), xpMax: num(g.xp_max), coins: num(g.coins), bestMs: typeof g.best_ms === 'number' ? g.best_ms : null };
  }
  return {
    games,
    wheel: list(o.wheel).flatMap((x) => {
      const w = obj(x);
      const kind = kindOf(w.kind);
      return kind ? [{ kind, amount: num(w.amount), weight: num(w.weight) }] : [];
    }),
    rounds: num(o.rounds),
    roundsNeeded: Math.max(1, num(o.rounds_needed, 5)),
    spun: o.spun === true,
    chestOpened: o.chest_opened === true,
    streak: num(o.streak),
    xpBonus: num(o.xp_bonus),
  };
}

export function parsePrize(raw: unknown): Prize | null {
  const o = obj(raw);
  const kind = kindOf(o.kind);
  if (!kind) return null;
  const name = obj(o.name);
  return { kind, amount: num(o.amount), name: typeof name.ar === 'string' && typeof name.en === 'string' ? { ar: name.ar, en: name.en } : null };
}

export function parseQuestions(payload: unknown): Question[] {
  return list(obj(payload).questions).flatMap((x, index) => {
    const q = obj(x);
    const options = list(q.options).filter((s): s is string => typeof s === 'string');
    const subject = q.skill ?? q.item ?? q.hero;
    return typeof subject === 'string' && typeof q.answer === 'string' && options.includes(q.answer)
      ? [{ index, subject, answer: q.answer, options, delta: q.delta === undefined ? null : Number(q.delta) || null }]
      : [];
  });
}

/** Leaves out questions about things this version of the app has no name, text or picture for. */
export const playable = (questions: readonly Question[], known: (id: string) => boolean, askable: (subject: string) => boolean = known) =>
  questions.filter((q) => askable(q.subject) && q.options.every(known)).slice(0, QUESTIONS_PER_ROUND);

export interface RoundResult {
  score: number;
  timeMs: number | null;
  coins: number;
  xp: number;
  bonusXp: number;
}
export function parseResult(raw: unknown): RoundResult {
  const o = obj(raw);
  return { score: num(o.score), timeMs: typeof o.time_ms === 'number' ? o.time_ms : null, coins: num(o.coins), xp: num(o.xp), bonusXp: num(o.bonus_xp) };
}

// Practice: rounds made on the phone for guests and offline play. They never pay.
export type Random = () => number;
export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function practiceShadow(heroes: readonly { id: string; roles: readonly HeroRole[] }[], random: Random = Math.random): Question[] {
  if (heroes.length < 4) return [];
  return shuffle(heroes, random).slice(0, QUESTIONS_PER_ROUND).map((h, index) => {
    const others = shuffle(heroes.filter((x) => x.id !== h.id), random);
    const close = others.filter((x) => x.roles.some((r) => h.roles.includes(r)));
    const wrong = [...close, ...others.filter((x) => !close.includes(x))].slice(0, 3).map((x) => x.id);
    return { index, subject: h.id, answer: h.id, options: shuffle([h.id, ...wrong], random), delta: null };
  });
}

/** Wrong choices are heroes the enemy counters; a hero that counters it in any entry is never one of them. */
export function practiceCounter(counters: readonly Pick<HeroCounter, 'heroId' | 'counterHeroId'>[], random: Random = Math.random): Question[] {
  const beatenBy = new Map<string, Set<string>>();
  const beats = new Map<string, Set<string>>();
  for (const c of counters) {
    beatenBy.set(c.heroId, (beatenBy.get(c.heroId) ?? new Set()).add(c.counterHeroId));
    beats.set(c.counterHeroId, (beats.get(c.counterHeroId) ?? new Set()).add(c.heroId));
  }
  const out: Question[] = [];
  for (const enemy of shuffle([...beatenBy.keys()], random)) {
    const good = beatenBy.get(enemy)!;
    const wrong = shuffle([...(beats.get(enemy) ?? [])].filter((x) => !good.has(x)), random).slice(0, 2);
    const answer = shuffle([...good].filter((x) => x !== enemy), random)[0];
    if (!answer || wrong.length < 2) continue;
    out.push({ index: out.length, subject: enemy, answer, options: shuffle([answer, ...wrong], random), delta: null });
    if (out.length === QUESTIONS_PER_ROUND) break;
  }
  return out;
}

export function practiceSkill(skills: readonly { id: string; heroId: string }[], heroes: readonly { id: string; roles: readonly HeroRole[] }[], random: Random = Math.random): Question[] {
  const byHero = new Map<string, string[]>();
  for (const s of skills) byHero.set(s.heroId, [...(byHero.get(s.heroId) ?? []), s.id]);
  // Same choice of heroes as the shadows, with one skill of each.
  return practiceShadow(heroes.filter((h) => byHero.has(h.id)), random).map((q) => ({ ...q, subject: shuffle(byHero.get(q.answer)!, random)[0]! }));
}

export function practiceItem(items: readonly { id: string; category: string }[], random: Random = Math.random): Question[] {
  if (items.length < 4) return [];
  return shuffle(items, random).slice(0, QUESTIONS_PER_ROUND).map((item, index) => {
    const others = shuffle(items.filter((x) => x.id !== item.id), random);
    const wrong = [...others.filter((x) => x.category === item.category), ...others.filter((x) => x.category !== item.category)].slice(0, 3).map((x) => x.id);
    return { index, subject: item.id, answer: item.id, options: shuffle([item.id, ...wrong], random), delta: null };
  });
}

/** Skill texts name their hero ("Layla fires…"): the name becomes dots, in both languages. */
export function hideName(text: string, names: readonly string[]): string {
  const parts = names.flatMap((n) => [n, ...n.split(/\s+/).filter((w) => w.length > 2)]);
  const longest = [...new Set(parts)].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return longest.length ? text.replace(new RegExp(longest.join('|'), 'gi'), '•••') : text;
}

export const practiceWaits = (random: Random = Math.random) => Array.from({ length: REACTION_TRIES }, () => 1500 + Math.floor(random() * 2500));

export type CardKind = 'hero' | 'item';
export interface MemoryCard {
  key: string;
  pair: string;
  kind: CardKind;
  id: string;
}
/** Half heroes, half items, each twice. */
export function memoryDeck(heroes: readonly string[], items: readonly string[], random: Random = Math.random): MemoryCard[] {
  const half = MEMORY_PAIRS / 2;
  const faces = [...shuffle(heroes, random).slice(0, half).map((id) => ({ kind: 'hero' as const, id })), ...shuffle(items, random).slice(0, half).map((id) => ({ kind: 'item' as const, id }))];
  return shuffle(faces.flatMap((f) => ['a', 'b'].map((side) => ({ ...f, pair: `${f.kind}-${f.id}`, key: `${f.kind}-${f.id}-${side}` }))), random);
}

export const average = (values: readonly number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0);
/** 48_300 → "48.3" */
export const seconds = (ms: number) => (ms / 1000).toFixed(1);

/** Chance of each slice in percent, from the same weights the server uses. */
export function chances(wheel: readonly WheelSlice[]): number[] {
  const total = wheel.reduce((s, w) => s + w.weight, 0);
  return wheel.map((w) => (total ? (w.weight / total) * 100 : 0));
}

/** Clockwise turn that stops the pointer (at the top) on the middle of `slot`, a little off-centre. */
export function wheelStop(slot: number, slices: number, turns: number, offset: number): number {
  const slice = 360 / slices;
  return turns * 360 - (slot * slice + slice / 2) + Math.max(-0.35, Math.min(0.35, offset)) * slice;
}

export type ArcadeErrorCode = 'offline' | 'signed_out' | 'suspended' | 'limit' | 'used' | 'locked' | 'expired' | 'unavailable' | 'refused' | 'unknown';
export const ARCADE_ERRORS: Record<ArcadeErrorCode, { ar: string; en: string }> = {
  offline: { ar: 'مفيش إنترنت. جرّب تاني.', en: 'No connection. Try again.' },
  signed_out: { ar: 'سجّل دخول عشان تكسب.', en: 'Sign in to earn prizes.' },
  suspended: { ar: 'حسابك موقوف دلوقتي. كلّم الدعم.', en: 'Your account is suspended. Contact Support.' },
  limit: { ar: 'لعبت جولات كتير النهارده. ارجع بكرة.', en: 'You played a lot of rounds today. Come back tomorrow.' },
  used: { ar: 'أخدتها النهارده. ارجع بكرة.', en: 'Already used today. Come back tomorrow.' },
  locked: { ar: 'العب 5 جولات الأول عشان الصندوق يفتح.', en: 'Play 5 rounds first to open the chest.' },
  expired: { ar: 'الجولة دي وقتها خلص. ابدأ واحدة جديدة.', en: 'This round ran out of time. Start a new one.' },
  unavailable: { ar: 'اللعبة مقفولة دلوقتي.', en: 'This game is closed for now.' },
  refused: { ar: 'النتيجة دي متقبلتش. العب جولة جديدة.', en: 'This result was not accepted. Play a new round.' },
  unknown: { ar: 'حصلت مشكلة. جرّب تاني.', en: 'Something went wrong. Try again.' },
};
export function mapArcadeError(message: string | null | undefined): ArcadeErrorCode {
  const m = message ?? '';
  if (/sign in required|jwt/i.test(m)) return 'signed_out';
  if (/suspended/i.test(m)) return 'suspended';
  if (/round limit/i.test(m)) return 'limit';
  if (/already used/i.test(m)) return 'used';
  if (/chest is locked/i.test(m)) return 'locked';
  if (/expired|already finished|round not found/i.test(m)) return 'expired';
  if (/not available/i.test(m)) return 'unavailable';
  if (/too fast|bad result/i.test(m)) return 'refused';
  if (/fetch|network/i.test(m)) return 'offline';
  return 'unknown';
}
/** Sending the same result again can still work after these. */
export const canRetry = (code: ArcadeErrorCode) => code === 'offline' || code === 'unknown';
