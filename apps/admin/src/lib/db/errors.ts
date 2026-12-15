/**
 * Supabase / PostgREST errors → stable codes the UI can translate.
 * Raw database text is never shown to editors (it can leak schema details and is English-only).
 */
export const DB_ERRORS = ['duplicate', 'not_found', 'conflict', 'forbidden', 'invalid', 'reference', 'network', 'unknown'] as const;
export type DbError = (typeof DB_ERRORS)[number];

export interface PostgrestLikeError {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  status?: number;
}

export function mapDbError(error: PostgrestLikeError | null | undefined): DbError | null {
  if (!error) return null;
  switch (error.code) {
    case '23505':
      return 'duplicate';
    case '23503':
      return 'reference';
    case '23514':
    case '23502':
    case '22P02':
    case '22001':
    case '22003':
    case '22007':
      return 'invalid';
    case '42501':
      return 'forbidden';
    case 'PGRST116':
      return 'not_found';
    case 'PGRST301':
    case 'PGRST302':
      return 'forbidden';
  }
  if (error.status === 401 || error.status === 403) return 'forbidden';
  if (/fetch failed|network|ECONNREFUSED|ETIMEDOUT/i.test(error.message ?? '')) return 'network';
  return 'unknown';
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: DbError };
export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = <T = never>(error: DbError): Result<T> => ({ ok: false, error });
