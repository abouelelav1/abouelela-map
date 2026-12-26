/** Match videos read by Gemini (migration 061). Pure: shared by the page, the actions and the tests. */
import { parseYoutubeId } from '@abouelela/shared';

export interface Hero { slug: string; name: string }
export interface Ban { hero: string; slug: string | null }
export interface Pick extends Ban { player: string; lane: string }
export interface Side { team: string; bans: Ban[]; picks: Pick[] }
export interface Draft { blue: Side; red: Side; unsure: string[]; problems: string[] }
export interface Moment { at: number; t?: number; kind: string; ar: string; why: string; lesson: string; seen?: 'right' | 'partly' | 'wrong' | 'not_shown'; confidence?: number; was?: string }
export interface Play { winner: 'blue' | 'red' | 'unknown'; kills: { blue: number | null; red: number | null }; moments: Moment[]; lessons: string[]; unsure: string[]; checked?: boolean }
export type MatchStatus = 'queued' | 'draft' | 'play' | 'check' | 'review' | 'approved' | 'rejected' | 'failed';

export const LANES = ['exp', 'gold', 'mid', 'jungle', 'roam', 'unknown'] as const;
export const isWaiting = (status: MatchStatus) => status === 'queued' || status === 'draft' || status === 'play' || status === 'check';

/** "1:02:30", "12:05" or "45" (minutes) as seconds. */
export function parseTime(raw: string): number | null {
  const text = raw.trim();
  if (/^\d{1,3}$/.test(text)) return Number(text) * 60;
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(text);
  if (!m || (m[1] !== undefined && Number(m[2]) > 59)) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}
export function showTime(seconds: number): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(seconds % 60)}` : `${m}:${two(seconds % 60)}`;
}

/** Every YouTube link in a pasted text, once each. */
export function readVideoIds(text: string): string[] {
  const ids = text.split(/[\s,<>"]+/).map((x) => (/youtu/i.test(x) ? parseYoutubeId(x) : null));
  return [...new Set(ids.filter((x): x is string => Boolean(x)))];
}
export const MAX_VIDEOS = 30;
export type VideoStatus = 'queued' | 'scan' | 'split' | 'failed';

export type MatchError = 'bad_video' | 'bad_title' | 'bad_time' | 'bad_order' | 'bad_draft_length' | 'bad_game_length' | 'bad_source';
export interface NewMatch { videoId: string; title: string; draftStart: number; gameStart: number; gameEnd: number; sourceUrl: string | null }
type Result<T, E> = { ok: true; data: T } | { ok: false; error: E };

export function validateMatch(raw: { video: string; title: string; draftStart: string; gameStart: string; gameEnd: string; source: string }): Result<NewMatch, MatchError> {
  const no = (error: MatchError) => ({ ok: false as const, error });
  const videoId = parseYoutubeId(raw.video);
  if (!videoId) return no('bad_video');
  const title = raw.title.trim();
  if (title.length < 3 || title.length > 140) return no('bad_title');
  const [draftStart, gameStart, gameEnd] = [parseTime(raw.draftStart), parseTime(raw.gameStart), parseTime(raw.gameEnd)];
  if (draftStart === null || gameStart === null || gameEnd === null) return no('bad_time');
  if (gameStart <= draftStart || gameEnd <= gameStart) return no('bad_order');
  if (gameStart - draftStart > 1200) return no('bad_draft_length');
  if (gameEnd - gameStart > 3600) return no('bad_game_length');
  const source = raw.source.trim();
  if (source && (!/^https:\/\/\S+$/.test(source) || source.length > 500)) return no('bad_source');
  return { ok: true, data: { videoId, title, draftStart, gameStart, gameEnd, sourceUrl: source || null } };
}

/** Mistakes that show without watching the match. */
export function draftProblems(draft: Sides): string[] {
  const out: string[] = [];
  const all = [draft.blue, draft.red].flatMap((s) => [...s.picks, ...s.bans]);
  if (draft.blue.picks.length !== 5 || draft.red.picks.length !== 5) out.push('picks_missing');
  if (all.some((h) => !h.slug)) out.push('unknown_hero');
  const known = all.flatMap((h) => (h.slug ? [h.slug] : []));
  if (new Set(known).size !== known.length) out.push('hero_twice');
  return out;
}
type Sides = { blue: { picks: Ban[]; bans: Ban[] }; red: { picks: Ban[]; bans: Ban[] } };

/** The draft as the reviewer left it in the form. Fields: `blue.pick.0`, `blue.lane.0`, `blue.player.0`, `blue.ban.0`, `blue.team`. */
export function readDraft(get: (field: string) => string, heroes: readonly Hero[], unsure: string[]): Draft {
  const bySlug = new Map(heroes.map((h) => [h.slug, h]));
  const hero = (slug: string): Ban => {
    const found = bySlug.get(slug);
    return found ? { hero: found.name, slug: found.slug } : { hero: 'unknown', slug: null };
  };
  const side = (key: 'blue' | 'red'): Side => ({
    team: get(`${key}.team`).trim().slice(0, 60),
    picks: [0, 1, 2, 3, 4].map((i) => {
      const lane = get(`${key}.lane.${i}`);
      return { ...hero(get(`${key}.pick.${i}`)), player: get(`${key}.player.${i}`).trim().slice(0, 40), lane: (LANES as readonly string[]).includes(lane) ? lane : 'unknown' };
    }),
    // An empty ban is allowed: a team may skip one.
    bans: [0, 1, 2, 3, 4].map((i) => get(`${key}.ban.${i}`)).filter(Boolean).map(hero),
  });
  const draft: Draft = { blue: side('blue'), red: side('red'), unsure, problems: [] };
  return { ...draft, problems: draftProblems(draft) };
}
