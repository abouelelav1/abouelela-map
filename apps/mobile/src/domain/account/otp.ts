import { toAsciiDigits } from './validation';

/**
 * Sign-up e-mail OTP rules. Supabase sends a numeric code ({{ .Token }} in the "Confirm sign up"
 * template); its length is set in the project (6 by default, up to 10).
 */
export const OTP_MIN_LENGTH = 6;
export const OTP_MAX_LENGTH = 10;
/** Supabase refuses a new e-mail to the same address for 60 s; the button waits as long. */
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

/** Digits only (Arabic-Indic digits, spaces and dashes from pasted codes accepted). */
export function normalizeOtp(value: string): string {
  return toAsciiDigits(value).replace(/\D/g, '').slice(0, OTP_MAX_LENGTH);
}

export const isCompleteOtp = (code: string, length = OTP_MIN_LENGTH) => /^\d+$/.test(code) && code.length >= length && code.length <= OTP_MAX_LENGTH;

/** Seconds left before another code may be requested (0 = allowed now). */
export function resendSecondsLeft(lastSentAt: number | null, now: number, cooldown = OTP_RESEND_COOLDOWN_SECONDS): number {
  if (lastSentAt === null) return 0;
  return Math.max(0, Math.ceil((lastSentAt + cooldown * 1000 - now) / 1000));
}

/** Reads the wait time Supabase puts in its rate-limit message ("… after 37 seconds"). */
export function cooldownFromMessage(message: string | null | undefined): number | null {
  const m = /after\s+(\d+)\s+seconds?/i.exec(message ?? '');
  return m ? Number(m[1]) : null;
}
