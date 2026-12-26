/** Finds the games inside a whole broadcast from a few seconds every five minutes. Pure: tested without the network. */
export interface Sample { t: number; state: 'game' | 'draft' | 'other'; clock: number }
export interface Game { draft_start: number; game_start: number; game_end: number }
export interface VideoRow {
  id: string;
  video_id: string;
  title: string | null;
  length: number | null;
  status: string;
  interaction_id: string | null;
  samples: Sample[];
  batch: number;
  model: string | null;
  tries: number;
  updated_at: string;
}

export const STEP = 300;
const LOOK = 4;
/** Without a known length the search ends here. */
const LONGEST = 12 * 3600;
/** A pause in the game moves its start by this much at most between two looks. */
const DRIFT = 240;
/** The picks and bans take about seven minutes. */
const DRAFT = 480;

/** The seconds of the next looks; empty when the video is done. */
export function nextTimes(v: Pick<VideoRow, 'samples' | 'batch' | 'length'>): number[] {
  const from = v.samples.length ? v.samples[v.samples.length - 1]!.t + STEP : STEP;
  const end = Math.min(v.length ?? LONGEST, LONGEST) - LOOK;
  // Nothing for 100 minutes after the last game: the show is over, or the video is.
  const lastGame = v.samples.findLast((s) => s.state === 'game')?.t;
  if (v.length === null && lastGame !== undefined && from - lastGame > 20 * STEP) return [];
  return Array.from({ length: v.batch }, (_, i) => from + i * STEP).filter((t) => t <= end);
}

export function scanBody(v: VideoRow, times: readonly number[], model: string): Record<string, unknown> {
  return {
    model,
    background: true,
    input: [
      ...times.map((t) => ({ type: 'video', uri: `https://www.youtube.com/watch?v=${v.video_id}`, resolution: 'medium', processing: { type: 'static', start_offset: `${t}s`, end_offset: `${t + LOOK}s`, fps: 1 } })),
      {
        type: 'text',
        text: [
          `These are ${times.length} very short clips, in order, from a Mobile Legends: Bang Bang broadcast. Say what each clip shows.`,
          '"game" = live play with the score bar and the match clock at the top centre. "draft" = the pick and ban screen. "other" = anything else: hosts, breaks, advertisements, replays, highlights, results.',
          'For "game", "clock" is the match clock exactly as written on the screen (MM:SS). If it cannot be read, or for the other kinds, write "". Do not guess.',
          'Give one answer for each clip; "clip" counts from 1.',
        ].join('\n'),
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          clips: { type: 'array', items: { type: 'object', properties: { clip: { type: 'integer' }, state: { type: 'string', enum: ['game', 'draft', 'other'] }, clock: { type: 'string' } }, required: ['clip', 'state', 'clock'] } },
        },
        required: ['clips'],
      },
    },
  };
}

/** One sample for each look. A look without an answer makes the whole answer bad, so it is asked again. */
export function readScan(json: string, times: readonly number[]): Sample[] {
  const raw = JSON.parse(json) as { clips?: { clip?: unknown; state?: unknown; clock?: unknown }[] };
  const byClip = new Map((Array.isArray(raw.clips) ? raw.clips : []).map((c) => [Number(c.clip), c]));
  return times.map((t, i) => {
    const c = byClip.get(i + 1);
    if (!c) throw new Error('missing clip');
    const m = /^(\d{1,2}):([0-5]\d)$/.exec(String(c.clock ?? '').trim());
    const state = c.state === 'game' && m ? 'game' : c.state === 'draft' ? 'draft' : 'other';
    return { t, state, clock: state === 'game' && m ? Number(m[1]) * 60 + Number(m[2]) : -1 };
  });
}

/** A game is two looks or more whose clocks point at one start. A replay between games points somewhere else. */
export function findGames(samples: readonly Sample[], length: number | null): Game[] {
  const runs: Sample[][] = [];
  for (const s of samples.filter((x) => x.state === 'game')) {
    const run = runs.find((r) => {
      const last = r[r.length - 1]!;
      const shift = s.t - s.clock - (last.t - last.clock);
      return s.clock > last.clock && shift >= -30 && shift <= DRIFT;
    });
    if (run) run.push(s);
    else runs.push([s]);
  }
  const games = runs
    .filter((r) => r.length >= 2)
    .map((r) => ({ start: Math.max(1, r[0]!.t - r[0]!.clock), last: r[r.length - 1]!.t }))
    .sort((a, b) => a.start - b.start);
  return games.flatMap(({ start, last }, i) => {
    // The end lies between the last look at the game and the next one, which is kept so the winner is seen.
    const end = Math.min(last + STEP, length ?? Infinity, games[i + 1]?.start ?? Infinity, start + 3600);
    const draft = Math.max(0, start - DRAFT, i ? Math.min(games[i - 1]!.last, start - 1) : 0);
    return end > start ? [{ draft_start: draft, game_start: start, game_end: end }] : [];
  });
}

export const lengthOf = (page: string): number | null => {
  const n = Number(/"lengthSeconds":"(\d{1,6})"/.exec(page)?.[1]);
  return n > 0 ? n : null;
};
