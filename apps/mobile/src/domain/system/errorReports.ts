const EXPECTED = /network|failed to fetch|fetch failed|offline|timeout|timed out|abort|jwt expired|sign in required|account suspended|posting muted|daily posting limit/i;

/**
 * Turns a failed request into an error worth reporting, or null when it is an everyday situation:
 * no connection, an expired session, or a rule the app already explains to the player (typed
 * failures carry a `code`; only `unknown` means nobody expected it).
 */
export function reportableError(error: unknown): Error | null {
  if (!error || typeof error !== 'object') return typeof error === 'string' && !EXPECTED.test(error) ? new Error(error) : null;
  const e = error as { name?: unknown; message?: unknown; code?: unknown };
  const message = typeof e.message === 'string' ? e.message : '';
  if (EXPECTED.test(message)) return null;
  const typed = error instanceof Error && typeof e.name === 'string' && e.name.endsWith('Failure');
  if (typed && e.code !== 'unknown') return null;
  if (error instanceof Error) return error;
  // Supabase errors are plain objects: keep the code and message, never the details (may hold row values).
  return new Error(`${typeof e.code === 'string' ? `[${e.code}] ` : ''}${message || 'request failed'}`);
}
