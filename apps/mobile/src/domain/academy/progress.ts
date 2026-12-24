import { LESSONS, type Lesson, type Question } from './lessons';

/** Best score per lesson. */
export type LessonScores = Record<string, number>;
export const PASS_SCORE = 2;

export const isPassed = (scores: LessonScores, slug: string) => (scores[slug] ?? 0) >= PASS_SCORE;

/** Keeps the best score from the device and the account. */
export function mergeScores(a: LessonScores, b: LessonScores): LessonScores {
  const out = { ...a };
  for (const [slug, score] of Object.entries(b)) out[slug] = Math.max(out[slug] ?? 0, score);
  return out;
}

export function parseScores(raw: unknown): LessonScores {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const known = new Set(LESSONS.map((l) => l.slug));
  return Object.fromEntries(Object.entries(raw).flatMap(([slug, v]) => (known.has(slug) && typeof v === 'number' && v >= 0 && v <= 3 ? [[slug, v]] : [])));
}

export function gradeQuiz(quiz: readonly Question[], answers: readonly (number | null)[]): { score: number; passed: boolean } {
  const score = quiz.filter((q, i) => answers[i] === q.answer).length;
  return { score, passed: score >= PASS_SCORE };
}

/** First lesson the player has not passed and can open. */
export const nextLesson = (scores: LessonScores, pro: boolean): Lesson | null => LESSONS.find((l) => !isPassed(scores, l.slug) && (pro || !l.pro)) ?? null;

export function lessonAfter(slug: string, pro: boolean): Lesson | null {
  const i = LESSONS.findIndex((l) => l.slug === slug);
  return i < 0 ? null : LESSONS.slice(i + 1).find((l) => pro || !l.pro) ?? null;
}
