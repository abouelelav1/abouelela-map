/** One question during a live, answered once (migration 067). Pure. */
export interface LiveChallenge {
  id: string;
  question: string;
  options: string[];
  coins: number;
  status: 'open' | 'settled' | 'cancelled';
  secondsLeft: number;
  /** From 1, like the server. */
  myChoice: number | null;
  correct: number | null;
  winners: number | null;
  counts: number[] | null;
}
export type ChallengeError = 'signed_out' | 'suspended' | 'closed' | 'answered' | 'offline' | 'unknown';
export type ChallengeStage = 'answer' | 'waiting' | 'closed' | 'won' | 'lost' | 'ended' | 'cancelled';

const whole = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null);

export function parseChallenge(rows: unknown): LiveChallenge | null {
  const r = (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null | undefined;
  const options = Array.isArray(r?.options) ? r.options.map(String) : [];
  if (!r || typeof r.id !== 'string' || options.length < 2) return null;
  return {
    id: r.id, question: String(r.question ?? ''), options, coins: whole(r.coins) ?? 0,
    status: r.status === 'settled' || r.status === 'cancelled' ? r.status : 'open',
    secondsLeft: Math.max(0, whole(r.seconds_left) ?? 0), myChoice: whole(r.my_choice), correct: whole(r.correct), winners: whole(r.winners),
    counts: Array.isArray(r.counts) && r.counts.length === options.length ? r.counts.map((n) => whole(n) ?? 0) : null,
  };
}

/** `left`: seconds left by the clock on the screen. */
export function stageOf(c: LiveChallenge, left: number): ChallengeStage {
  if (c.status === 'cancelled') return 'cancelled';
  if (c.status === 'settled') return c.myChoice === null ? 'ended' : c.myChoice === c.correct ? 'won' : 'lost';
  if (c.myChoice !== null) return 'waiting';
  return left > 0 ? 'answer' : 'closed';
}
/** Each choice's share, in whole percents; null while it is secret or empty. */
export function sharesOf(counts: number[] | null): number[] | null {
  const all = (counts ?? []).reduce((a, b) => a + b, 0);
  return counts && all > 0 ? counts.map((n) => Math.round((n / all) * 100)) : null;
}
export function challengeError(e: { message?: string | null; hint?: string | null } | null | undefined): ChallengeError {
  if (e?.hint === 'signed_out' || e?.hint === 'suspended' || e?.hint === 'closed' || e?.hint === 'answered') return e.hint;
  return /network|fetch|offline/i.test(e?.message ?? '') ? 'offline' : 'unknown';
}
