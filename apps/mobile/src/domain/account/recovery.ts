import { validatePassword, type FieldError } from './validation';

/**
 * Password recovery links. Supabase sends the user back to `mobapro://auth/reset` with either:
 *   - implicit flow:  #access_token=…&refresh_token=…&type=recovery
 *   - PKCE flow:      ?code=…
 *   - an error:       #error=access_denied&error_code=otp_expired&error_description=…
 * Parsed here (pure) so the reset screen and its tests share one implementation.
 */
export type RecoveryLink =
  | { kind: 'tokens'; accessToken: string; refreshToken: string }
  | { kind: 'code'; code: string }
  | { kind: 'error'; reason: 'expired' | 'invalid' }
  | { kind: 'none' };

function params(url: string): URLSearchParams {
  const merged = new URLSearchParams();
  const hashAt = url.indexOf('#');
  const queryAt = url.indexOf('?');
  const query = queryAt >= 0 ? url.slice(queryAt + 1, hashAt > queryAt ? hashAt : undefined) : '';
  const hash = hashAt >= 0 ? url.slice(hashAt + 1) : '';
  for (const part of [query, hash]) {
    for (const [key, value] of new URLSearchParams(part)) merged.set(key, value);
  }
  return merged;
}

export function parseRecoveryLink(url: string | null | undefined): RecoveryLink {
  if (!url) return { kind: 'none' };
  const p = params(url);
  const error = p.get('error_code') ?? p.get('error');
  if (error) return { kind: 'error', reason: /expired/i.test(error) || /expired/i.test(p.get('error_description') ?? '') ? 'expired' : 'invalid' };
  const accessToken = p.get('access_token');
  const refreshToken = p.get('refresh_token');
  if (accessToken && refreshToken) {
    const type = p.get('type');
    return type && type !== 'recovery' ? { kind: 'error', reason: 'invalid' } : { kind: 'tokens', accessToken, refreshToken };
  }
  const code = p.get('code');
  if (code && /^[A-Za-z0-9_-]{6,}$/.test(code)) return { kind: 'code', code };
  return { kind: 'none' };
}

export interface NewPasswordForm {
  password: string;
  confirm: string;
}

export function validateNewPassword(form: NewPasswordForm): Partial<Record<keyof NewPasswordForm, FieldError>> {
  const errors: Partial<Record<keyof NewPasswordForm, FieldError>> = {};
  const password = validatePassword(form.password);
  if (password) errors.password = password;
  if (form.confirm !== form.password) errors.confirm = 'passwords_mismatch';
  return errors;
}

/** Seconds left before another reset e-mail may be requested (Supabase rate-limits these). */
export const RESET_RESEND_SECONDS = 60;
export function resendWait(lastSentAt: number | null, now: number): number {
  if (lastSentAt === null) return 0;
  return Math.max(0, RESET_RESEND_SECONDS - Math.floor((now - lastSentAt) / 1000));
}
