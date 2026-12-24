export type DeletionErrorCode = 'credentials' | 'team_captain' | 'active_tournament' | 'admin_account' | 'offline' | 'unknown';

export function deletionErrorCode(error: unknown): DeletionErrorCode {
  const e = (error ?? {}) as { hint?: unknown; code?: unknown; message?: unknown };
  if (e.hint === 'team_captain' || e.hint === 'active_tournament' || e.hint === 'admin_account') return e.hint;
  if (e.code === 'invalid_credentials') return 'credentials';
  return /fetch|network/i.test(String(e.message ?? '')) ? 'offline' : 'unknown';
}
