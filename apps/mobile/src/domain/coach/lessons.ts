/** Moments of real matches that the team approved (migration 066). Pure. */
export const LESSON_KINDS = ['fight', 'objective', 'tower', 'rotation', 'mistake', 'ending'] as const;
export type LessonKind = (typeof LESSON_KINDS)[number];
export interface MatchLesson {
  id: string;
  match: string;
  videoId: string;
  /** Where to open the video, a little before the moment. */
  atSecond: number;
  /** The clock of the game itself. */
  clock: number;
  kind: LessonKind;
  what: string;
  why: string;
  lesson: string;
  heroIds: string[];
}

export function parseLessons(rows: unknown): MatchLesson[] {
  return (Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []).flatMap((r) => {
    const videoId = String(r.video_id ?? '');
    const lesson = String(r.lesson ?? '');
    if (!/^[\w-]{11}$/.test(videoId) || !lesson) return [];
    return [{
      id: String(r.id), match: String(r.title ?? ''), videoId, atSecond: Math.max(0, Number(r.at_second) || 0), clock: Math.max(0, Number(r.game_clock) || 0),
      kind: LESSON_KINDS.find((k) => k === r.kind) ?? 'fight', what: String(r.what ?? ''), why: String(r.why ?? ''), lesson,
      heroIds: Array.isArray(r.heroes) ? r.heroes.map(String) : [],
    }];
  });
}
export const lessonUrl = (l: Pick<MatchLesson, 'videoId' | 'atSecond'>) => `https://www.youtube.com/watch?v=${l.videoId}&t=${l.atSecond}s`;
export const gameClock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
