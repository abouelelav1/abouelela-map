/** Stable auth error codes (translated under `account.errors.*`) and the mapping from Supabase errors. */

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_taken'
  | 'weak_password'
  | 'email_not_confirmed'
  | 'rate_limited'
  | 'network'
  | 'unavailable'
  | 'reset_link_expired'
  | 'reset_link_invalid'
  | 'same_password'
  | 'otp_invalid'
  | 'email_send_failed'
  | 'device_full'
  | 'unknown';

export class AuthFailure extends Error {
  constructor(readonly code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AuthFailure';
  }
}

/** Maps Supabase / network errors to stable codes the UI can translate. */
export function toAuthFailure(error: unknown): AuthFailure {
  if (error instanceof AuthFailure) return error;
  const e = error as { message?: string; status?: number; code?: string } | null;
  const message = (e?.message ?? '').toLowerCase();
  const code = e?.code ?? '';
  if (code === 'invalid_credentials' || message.includes('invalid login credentials')) return new AuthFailure('invalid_credentials');
  if (code === 'user_already_exists' || code === 'email_exists' || message.includes('already registered')) return new AuthFailure('email_taken');
  // Checked before weak_password: Supabase's text ("New password should be different…") also matches it.
  if (code === 'same_password' || message.includes('different from the old password')) return new AuthFailure('same_password');
  if (code === 'weak_password' || message.includes('password should')) return new AuthFailure('weak_password');
  if (code === 'otp_expired' || message.includes('link is invalid or has expired')) return new AuthFailure('reset_link_expired');
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) return new AuthFailure('email_not_confirmed');
  // The server could not send the confirmation / reset e-mail (SMTP down or misconfigured).
  if (message.includes('error sending') || message.includes('sending confirmation') || message.includes('sending recovery')) return new AuthFailure('email_send_failed');
  if (e?.status === 429 || code === 'over_request_rate_limit' || message.includes('rate limit')) return new AuthFailure('rate_limited');
  if (message.includes('network') || message.includes('fetch')) return new AuthFailure('network');
  return new AuthFailure('unknown', e?.message);
}
