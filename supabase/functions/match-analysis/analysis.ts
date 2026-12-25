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
  tokens: number;
  tries: number;
  updated_at: string;
}
export type Stage = 'draft' | 'play';
export interface Pick { hero: string; slug: string | null; player: string; lane: string }
export interface Ban { hero: string; slug: string | null }
export interface Side { team: string; bans: Ban[]; picks: Pick[] }
export interface Draft { blue: Side; red: Side; unsure: string[]; problems: string[] }
export interface Moment { at: number; kind: string; ar: string; why: string; lesson: string }
export interface Play { winner: 'blue' | 'red' | 'unknown'; kills: { blue: number | null; red: number | null }; moments: Moment[]; lessons: string[]; unsure: string[] }
export interface Hero { slug: string; name: string }

const LANES = ['exp', 'gold', 'mid', 'jungle', 'roam', 'unknown'];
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
    moments: list(object({ at: { type: 'string', description: 'MM:SS on the in-game clock' }, kind: { type: 'string', enum: KINDS }, what: str, why: str, lesson: str })),
    lessons: list(str),
    unsure: list(str),
  }),
};

const team = (s: Side) => `${s.team || '?'}: ${s.picks.map((p) => `${p.hero} (${p.lane})`).join(', ')}`;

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
    'For each: "at" is the in-game clock at the top of the screen; "what" is what happened; "why" is why it worked or failed (position, timing, vision, cooldowns, gold); "lesson" is what an ordinary player should do in ranked.',
    'Write "what", "why", "lesson", "lessons" and "unsure" in simple Egyptian Arabic, with game terms such as Lord, Turtle, Buff, Gank and hero names in English letters.',
    'Report only what is seen or heard in the video. No invented numbers. "lessons" is 3 to 5 short lessons from the whole game. If the end is not shown, the winner is "unknown". Put doubts in "unsure".',
  ].filter(Boolean).join('\n');
}

/** The body for Gemini's Interactions API. The draft is short and needs detail; the game is long and does not. */
export function requestBody(stage: Stage, row: MatchRow, heroes: readonly Hero[], model: string): Record<string, unknown> {
  const [from, to] = stage === 'draft' ? [row.draft_start, row.game_start] : [row.game_start, row.game_end];
  return {
    model,
    background: true,
    input: [
      {
        type: 'video',
        uri: `https://www.youtube.com/watch?v=${row.video_id}`,
        resolution: stage === 'draft' ? 'high' : 'low',
        processing: { type: 'static', start_offset: `${from}s`, end_offset: `${to}s`, fps: stage === 'draft' ? 0.5 : 1 },
      },
      { type: 'text', text: prompt(stage, row, heroes) },
    ],
    response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMAS[stage] },
  };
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

export function parsePlay(json: string): Play {
  const raw = obj(JSON.parse(json));
  const kills = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 200 ? (v as number) : null);
  return {
    winner: raw.winner === 'blue' || raw.winner === 'red' ? raw.winner : 'unknown',
    kills: { blue: kills(raw.blue_kills), red: kills(raw.red_kills) },
    moments: arr(raw.moments)
      .map(obj)
      .map((m) => ({ at: clock(m.at), kind: KINDS.includes(String(m.kind)) ? String(m.kind) : 'fight', ar: text(m.what, 500), why: text(m.why, 500), lesson: text(m.lesson, 500) }))
      .filter((m) => m.ar)
      .slice(0, 12),
    lessons: texts(raw.lessons, 6, 300),
    unsure: texts(raw.unsure, 10, 300),
  };
}

/** A short reason that is safe to keep and show. */
export function reasonOf(status: number, body: unknown): string {
  const e = obj(obj(body).error);
  const message = text(e.message, 300) || text(obj(arr(obj(body).errors)[0]).message, 300);
  return `${status}${message ? ` ${message}` : ''}`.replace(/AIza[\w-]+|AQ\.[\w.-]+/g, '***');
}
