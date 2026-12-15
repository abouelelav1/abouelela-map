export const LOGIN_ERRORS = [
  'missing_fields',
  'invalid_email',
  'invalid_credentials',
  'email_not_confirmed',
  'no_access',
  'rate_limited',
  'network',
  'unknown',
] as const;
export type LoginError = (typeof LOGIN_ERRORS)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateLoginInput(email: string, password: string): LoginError | null {
  if (!email.trim() || !password) return 'missing_fields';
  if (!EMAIL.test(email.trim())) return 'invalid_email';
  return null;
}

/** Maps Supabase Auth errors to stable codes; never echoes server text to the screen. */
export function mapAuthError(error: { code?: string; status?: number; name?: string; message?: string } | null): LoginError | null {
  if (!error) return null;
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'network';
  if (error.code === 'over_request_rate_limit' || error.code === 'over_email_send_rate_limit' || error.status === 429) return 'rate_limited';
  if (error.code === 'email_not_confirmed') return 'email_not_confirmed';
  if (error.code === 'invalid_credentials' || error.status === 400) return 'invalid_credentials';
  if (/fetch|network|ECONNREFUSED/i.test(error.message ?? '')) return 'network';
  return 'unknown';
}
