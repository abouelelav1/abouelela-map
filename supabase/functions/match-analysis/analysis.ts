/** What Gemini is asked about one game, and how its answer is checked. Pure: tested without the network. */

export interface MatchRow {
  id: string;
  video_id: string;
  title: string;
  draft_start: number;
  game_start: number;
  game_end: number;
  status: string;
  token: string;
  interaction_id: string | null;
  draft: Draft | null;
  play: Play | null;
  tokens: number;
  /** The last model asked. */
  model: string | null;
  tries: number;
  updated_at: string;
}
export type Stage = 'draft' | 'play' | 'check';
export interface Pick { hero: string; slug: string | null; player: string; lane: string }
export interface Ban { hero: string; slug: string | null }
export interface Side { team: string; bans: Ban[]; picks: Pick[] }
export interface Draft { blue: Side; red: Side; unsure: string[]; problems: string[] }
export type Seen = 'right' | 'partly' | 'wrong' | 'not_shown';
/** `t`: seconds into the clip of the game, when the video gives it; it differs from the game clock after a pause.
 * `seen`, `confidence` and `was` come from the second look; `was` is the first wording when it changed. */
export interface Moment { at: number; t?: number; kind: string; ar: string; why: string; lesson: string; seen?: Seen; confidence?: number; was?: string }
export interface Play { winner: 'blue' | 'red' | 'unknown'; kills: { blue: number | null; red: number | null }; moments: Moment[]; lessons: string[]; unsure: string[]; checked?: boolean }
export interface Skill { name?: string; description?: string }
export interface Hero { slug: string; name: string; skills?: Skill[] | null }

const LANES = ['exp', 'gold', 'mid', 'jungle', 'roam', 'unknown'];
const SEEN = ['right', 'partly', 'wrong', 'not_shown'];
/** One clip is the draft; Gemini takes ten at most. */
const CLIPS = 9;
const KINDS = ['fight', 'objective', 'tower', 'rotation', 'mistake', 'ending'];
const str = { type: 'string' };
const list = (items: unknown) => ({ type: 'array', items });
const object = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties) });
const side = object({ team: str, bans: list(str), picks: list(object({ hero: str, player: str, lane: { type: 'string', enum: LANES } })) });
const SCHEMAS: Record<Stage, unknown> = {
  draft: object({ blue: side, red: side, unsure: list(str) }),
  play: object({
    winner: { type: 'string', enum: ['blue', 'red', 'unknown'] },
    blue_kills: { type: 'integer' },
    red_kills: { type: 'integer' },
    moments: list(object({ at: { type: 'string', description: 'MM:SS on the in-game clock' }, video: { type: 'string', description: 'MM:SS from the start of this clip' }, kind: { type: 'string', enum: KINDS }, what: str, why: str, lesson: str })),
    lessons: list(str),
    unsure: list(str),
  }),
  check: object({
    blue_bans: list(object({ hero: str, sure: { type: 'boolean' } })),
    red_bans: list(object({ hero: str, sure: { type: 'boolean' } })),
    moments: list(object({ clip: { type: 'integer' }, seen: { type: 'string', enum: SEEN }, at: { type: 'string', description: 'MM:SS on the in-game clock' }, what: str, why: str, lesson: str, confidence: { type: 'integer', minimum: 1, maximum: 10 } })),
  }),
};

const team = (s: Side) => `${s.team || '?'}: ${s.picks.map((p) => `${p.hero} (${p.lane})`).join(', ')}`;

/** The official skill texts of the ten heroes, so the model explains with them and not from memory. */
export function skillNotes(draft: Draft | null, heroes: readonly Hero[]): string {
  const bySlug = new Map(heroes.map((h) => [h.slug, h]));
  const lines = (draft ? [...draft.blue.picks, ...draft.red.picks] : []).flatMap((p) => {
    const hero = p.slug ? bySlug.get(p.slug) : undefined;
    const seen = new Set<string>();
    const skills = (hero?.skills ?? []).filter((s) => s.name && s.description && !seen.has(s.name) && seen.add(s.name));
    return hero && skills.length ? [`${hero.name}: ${skills.map((s) => `[${s.name}] ${s.description!.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').slice(0, 600)}`).join(' ')}`] : [];
  });
  return lines.length ? `Official skill texts of these heroes:\n${lines.join('\n')}\nA skill effect or a number that is not in these texts must not be written. Values that grow with the hero level must be worked out for the level at that time of the game.` : '';
}

/** The moments that get a clip, with their place in the list. */
export const clipMoments = (play: Play | null) => (play?.moments ?? []).map((m, index) => ({ m, index })).filter(({ m }) => m.at >= 0).slice(0, CLIPS);

function checkPrompt(row: MatchRow, heroes: readonly Hero[]): string {
  return [
    `These clips are from one game of Mobile Legends: Bang Bang ("${row.title}"). Clip 1 is the draft. Each clip after it is about 45 seconds round one moment that was described earlier, maybe wrongly.`,
    row.draft ? `Picks: blue ${team(row.draft.blue)}. Red ${team(row.draft.red)}.` : '',
    `Clip 1: read the bans of each side, in their order on the screen, up to five. They are small and grey: look also at the instant each ban is made, when the hero is shown larger. Use names from this list: ${heroes.map((h) => h.name).join(', ')}. "sure" is true only when the portrait or a written name is clear. Otherwise write "unknown".`,
    'The other clips. Compare each description with what you see:',
    ...clipMoments(row.play).map(({ m }, i) => `Clip ${i + 2} (game clock about ${showClock(m.at)}): ${m.ar} | why: ${m.why} | lesson: ${m.lesson}`),
    '"seen": right = the clip shows it as described; partly = something in it is different (who, when, or the order); wrong = the clip shows something else; not_shown = the clip does not show it.',
    'For every clip write "at" (the exact in-game clock of the event), and "what", "why" and "lesson" again, corrected, in simple Egyptian Arabic with game terms and hero names in English letters. Keep what was right. "why" must follow from what is seen, not from general knowledge. "confidence" is from 1 to 10.',
    skillNotes(row.draft, heroes),
  ].filter(Boolean).join('\n');
}

function prompt(stage: Stage, row: MatchRow, heroes: readonly Hero[]): string {
  if (stage === 'draft') {
    return [
      `This part of a Mobile Legends: Bang Bang broadcast ("${row.title}") shows the draft of one game.`,
      'Read the final draft from the screen: the picks and the bans of the blue side (left) and the red side (right), the player name under each pick and the lane when it is shown.',
      'Look at the portraits and any written hero names at the END of the draft, after swaps. Do not use what you know about the teams or the players, and do not guess.',
      `Hero names must be spelled exactly as in this list: ${heroes.map((h) => h.name).join(', ')}.`,
      'If you cannot recognise a hero, write "unknown" for it. In "unsure", say in Egyptian Arabic what you are not certain of.',
    ].join('\n');
  }
  return [
    `This is one full game of Mobile Legends: Bang Bang from "${row.title}".`,
    row.draft ? `The draft, read earlier and possibly with mistakes: blue ${team(row.draft.blue)}. Red ${team(row.draft.red)}.` : '',
    'You are a coach who prepares lessons for Egyptian players. Find the 6 to 10 moments that decided the game.',
    'For each: "at" is the in-game clock at the top of the screen; "video" is how far into this clip it happens (it differs from the clock when the game was paused); "what" is what happened; "why" is why it worked or failed (position, timing, vision, cooldowns, gold); "lesson" is what an ordinary player should do in ranked.',
    'Write "what", "why", "lesson", "lessons" and "unsure" in simple Egyptian Arabic, with game terms such as Lord, Turtle, Buff, Gank and hero names in English letters.',
    skillNotes(row.draft, heroes),
    'Report only what is seen or heard in the video. No invented numbers. "lessons" is 3 to 5 short lessons from the whole game. If the end is not shown, the winner is "unknown". Put doubts in "unsure".',
  ].filter(Boolean).join('\n');
}

/** About 45 seconds round a moment. A clock misread past the end of the game still gives a real clip: the last seconds. */
function clipOf(row: MatchRow, m: Moment): [from: number, to: number] {
  const middle = Math.min(row.game_start + (m.t ?? m.at), row.game_end);
  return [Math.max(row.game_start, middle - 20), Math.max(Math.min(row.game_end, middle + 25), row.game_start + 1)];
}

/** The body for Gemini's Interactions API. The draft is short and needs detail; the game is long and does not. */
export function requestBody(stage: Stage, row: MatchRow, heroes: readonly Hero[], model: string): Record<string, unknown> {
  const clip = (from: number, to: number, resolution: string, fps: number) => ({
    type: 'video',
    uri: `https://www.youtube.com/watch?v=${row.video_id}`,
    resolution,
    processing: { type: 'static', start_offset: `${from}s`, end_offset: `${to}s`, fps },
  });
  if (stage === 'check') {
    return {
      model,
      background: true,
      input: [
        // `high` is the sharpest that video has.
        clip(row.draft_start, row.game_start, 'high', 0.5),
        ...clipMoments(row.play).map(({ m }) => clip(...clipOf(row, m), 'medium', 1)),
        { type: 'text', text: checkPrompt(row, heroes) },
      ],
      response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMAS.check },
    };
  }
  const [from, to] = stage === 'draft' ? [row.draft_start, row.game_start] : [row.game_start, row.game_end];
  return {
    model,
    background: true,
    input: [
      clip(from, to, stage === 'draft' ? 'high' : 'low', stage === 'draft' ? 0.5 : 1),
      { type: 'text', text: prompt(stage, row, heroes) },
    ],
    response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMAS[stage] },
  };
}

/** The model that answered last goes on; after a stumble (`tries`) the next one takes over. */
export function modelFor(models: readonly string[], last: string | null, tries: number): string {
  const at = models.indexOf(last ?? '');
  return models[at < 0 ? 0 : (at + (tries > 0 ? 1 : 0)) % models.length]!;
}

/** The text of a finished answer. */
export function answerText(interaction: unknown): string {
  const steps = (interaction as { steps?: { type?: string; content?: { type?: string; text?: string }[] }[] })?.steps;
  return (Array.isArray(steps) ? steps : [])
    .filter((s) => s?.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .map((c) => (c?.type === 'text' ? (c.text ?? '') : ''))
    .join('');
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const askedSeconds = (body: Record<string, unknown>): number =>
  arr(body.input).map((c) => obj(obj(c).processing)).reduce((n, p) => n + (parseInt(text(p.end_offset, 9), 10) - parseInt(text(p.start_offset, 9), 10) || 0), 0);
const texts = (v: unknown, count: number, max: number) => arr(v).map((x) => text(x, max)).filter(Boolean).slice(0, count);
const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export function parseDraft(json: string, heroes: readonly Hero[]): Draft {
  const slugs = new Map(heroes.map((h) => [key(h.name), h]));
  const hero = (name: unknown): Ban => {
    const found = slugs.get(key(text(name, 40)));
    return { hero: found?.name ?? (text(name, 40) || 'unknown'), slug: found?.slug ?? null };
  };
  const read = (v: unknown): Side => {
    const s = obj(v);
    return {
      team: text(s.team, 60),
      bans: arr(s.bans).slice(0, 5).map(hero),
      picks: arr(s.picks).slice(0, 5).map((p) => ({ ...hero(obj(p).hero), player: text(obj(p).player, 40), lane: LANES.includes(String(obj(p).lane)) ? String(obj(p).lane) : 'unknown' })),
    };
  };
  const raw = obj(JSON.parse(json));
  const draft: Draft = { blue: read(raw.blue), red: read(raw.red), unsure: texts(raw.unsure, 10, 300), problems: [] };
  draft.problems = draftProblems(draft);
  return draft;
}

/** Mistakes that show without watching: a hero twice, a missing pick, a name that is not a hero. */
export function draftProblems(draft: Sides): string[] {
  const out: string[] = [];
  const all = [draft.blue, draft.red].flatMap((s) => [...s.picks, ...s.bans]);
  if (draft.blue.picks.length !== 5 || draft.red.picks.length !== 5) out.push('picks_missing');
  if (all.some((h) => !h.slug)) out.push('unknown_hero');
  const known = all.flatMap((h) => (h.slug ? [h.slug] : []));
  if (new Set(known).size !== known.length) out.push('hero_twice');
  return out;
}
type Sides = { blue: Omit<Side, 'team'>; red: Omit<Side, 'team'> };

/** "12:34" as seconds; -1 when it is not a time. */
export function clock(value: unknown): number {
  const m = /^(\d{1,3}):([0-5]\d)$/.exec(text(value, 10));
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}

/** The place in the clip, when it is believable: at the game clock or later, by the pauses. */
const place = (at: number, t: number) => (at >= 0 && t > at && t - at <= 900 ? { t } : {});

export function parsePlay(json: string): Play {
  const raw = obj(JSON.parse(json));
  const kills = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 200 ? (v as number) : null);
  return {
    winner: raw.winner === 'blue' || raw.winner === 'red' ? raw.winner : 'unknown',
    kills: { blue: kills(raw.blue_kills), red: kills(raw.red_kills) },
    moments: arr(raw.moments)
      .map(obj)
      .map((m) => ({ at: clock(m.at), ...place(clock(m.at), clock(m.video)), kind: KINDS.includes(String(m.kind)) ? String(m.kind) : 'fight', ar: text(m.what, 500), why: text(m.why, 500), lesson: text(m.lesson, 500) }))
      .filter((m) => m.ar)
      .slice(0, 12),
    lessons: texts(raw.lessons, 6, 300),
    unsure: texts(raw.unsure, 10, 300),
  };
}

const showClock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Puts the second look into the reading: bans that both looks agree on, and each moment with its verdict. */
export function applyCheck(json: string, draft: Draft, play: Play, heroes: readonly Hero[]): { draft: Draft; play: Play } {
  const raw = obj(JSON.parse(json));
  const names = new Map(heroes.map((h) => [key(h.name), h]));
  // Small grey portraits invite guesses, also "sure" ones: a ban stays only when both looks read it on that side.
  const bans = (old: Ban[], v: unknown): Ban[] => {
    const again = new Set(arr(v).map((b) => names.get(key(text(obj(b).hero, 40)))?.slug));
    return old.map((b) => (b.slug && again.has(b.slug) ? b : { hero: 'unknown', slug: null }));
  };
  const next: Draft = { ...draft, blue: { ...draft.blue, bans: bans(draft.blue.bans, raw.blue_bans) }, red: { ...draft.red, bans: bans(draft.red.bans, raw.red_bans) } };
  next.problems = draftProblems(next);

  const moments = [...play.moments];
  const answers = new Map(arr(raw.moments).map(obj).map((m) => [Number(m.clip), m]));
  clipMoments(play).forEach(({ m, index }, i) => {
    const a = answers.get(i + 2);
    if (!a || !SEEN.includes(String(a.seen))) return;
    const seen = String(a.seen) as Seen;
    const level = Number(a.confidence);
    const confidence = Number.isInteger(level) && level >= 1 && level <= 10 ? level : undefined;
    const ar = text(a.what, 500);
    // Nothing better was seen, so the first wording stays, with its verdict.
    if (seen === 'right' || seen === 'not_shown' || !ar) {
      moments[index] = { ...m, seen, confidence };
      return;
    }
    const at = clock(a.at);
    const shift = at >= 0 && Math.abs(at - m.at) <= 60 ? at - m.at : 0;
    moments[index] = { ...m, at: m.at + shift, ...(m.t === undefined ? {} : { t: m.t + shift }), ar, why: text(a.why, 500) || m.why, lesson: text(a.lesson, 500) || m.lesson, seen, confidence, was: m.ar };
  });
  return { draft: next, play: { ...play, moments, checked: true } };
}

/** A short reason that is safe to keep and show. */
export function reasonOf(status: number, body: unknown): string {
  const e = obj(obj(body).error);
  const message = text(e.message, 300) || text(obj(arr(obj(body).errors)[0]).message, 300);
  return `${status}${message ? ` ${message}` : ''}`.replace(/AIza[\w-]+|AQ\.[\w.-]+/g, '***');
}
