import { toAsciiDigits } from '@/domain/account/validation';

/**
 * Seasonal verification form rules. They mirror the database guard in
 * supabase/migrations/011_verification_payments_hardening.sql, so the app rejects bad input
 * before the upload and the server rejects anything that slips through.
 */
export const VERIFICATION_LIMITS = {
  maxRoles: 3,
  maxHeroes: 5,
  maxMatches: 200_000,
  maxScreenshotBytes: 5 * 1024 * 1024,
} as const;

export const SCREENSHOT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ScreenshotMime = (typeof SCREENSHOT_MIME_TYPES)[number];

export type VerificationFieldError =
  | 'required'
  | 'invalid_player_id'
  | 'invalid_server_id'
  | 'invalid_matches'
  | 'too_many_roles'
  | 'too_many_heroes'
  | 'screenshot_required'
  | 'screenshot_type'
  | 'screenshot_too_large';

export interface VerificationFormValues {
  mlbbPlayerId: string;
  mlbbServerId: string;
  totalMatches: string;
  roles: readonly string[];
  heroIds: readonly string[];
  screenshot: { uri: string; mimeType: string | null | undefined; fileSize: number | null | undefined } | null;
}

export interface VerificationInput {
  mlbbPlayerId: string;
  mlbbServerId: string;
  totalMatches: number;
  roles: string[];
  heroIds: string[];
  screenshot: { uri: string; mimeType: ScreenshotMime; fileSize: number | null };
}

export type VerificationFormErrors = Partial<Record<keyof VerificationFormValues, VerificationFieldError>>;

/** Player / server ids as digits only (Arabic-Indic digits and spaces accepted on input). */
const digits = (value: string) => toAsciiDigits(value).replace(/[\s-]/g, '');

export function screenshotMimeOf(mimeType: string | null | undefined, uri: string): ScreenshotMime | null {
  const lowered = (mimeType ?? '').toLowerCase();
  if ((SCREENSHOT_MIME_TYPES as readonly string[]).includes(lowered)) return lowered as ScreenshotMime;
  if (lowered === 'image/jpg') return 'image/jpeg';
  // Some Android pickers omit the mime type: fall back to the file extension.
  const ext = /\.([a-z0-9]+)(?:\?|$)/i.exec(uri)?.[1]?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return null;
}

export function validateVerificationForm(
  values: VerificationFormValues,
): { ok: true; value: VerificationInput } | { ok: false; errors: VerificationFormErrors } {
  const errors: VerificationFormErrors = {};
  const playerId = digits(values.mlbbPlayerId);
  const serverId = digits(values.mlbbServerId);
  const matchesText = digits(values.totalMatches);

  if (!playerId) errors.mlbbPlayerId = 'required';
  else if (!/^[0-9]{4,20}$/.test(playerId)) errors.mlbbPlayerId = 'invalid_player_id';

  if (!serverId) errors.mlbbServerId = 'required';
  else if (!/^[0-9]{2,10}$/.test(serverId)) errors.mlbbServerId = 'invalid_server_id';

  const matches = Number(matchesText);
  if (!matchesText) errors.totalMatches = 'required';
  else if (!/^[0-9]+$/.test(matchesText) || matches > VERIFICATION_LIMITS.maxMatches) errors.totalMatches = 'invalid_matches';

  const roles = [...new Set(values.roles)];
  if (roles.length > VERIFICATION_LIMITS.maxRoles) errors.roles = 'too_many_roles';
  const heroIds = [...new Set(values.heroIds)];
  if (heroIds.length > VERIFICATION_LIMITS.maxHeroes) errors.heroIds = 'too_many_heroes';

  let mime: ScreenshotMime | null = null;
  if (!values.screenshot) errors.screenshot = 'screenshot_required';
  else {
    mime = screenshotMimeOf(values.screenshot.mimeType, values.screenshot.uri);
    if (!mime) errors.screenshot = 'screenshot_type';
    else if ((values.screenshot.fileSize ?? 0) > VERIFICATION_LIMITS.maxScreenshotBytes) errors.screenshot = 'screenshot_too_large';
  }

  if (Object.keys(errors).length > 0 || !values.screenshot || !mime) return { ok: false, errors };
  return {
    ok: true,
    value: {
      mlbbPlayerId: playerId,
      mlbbServerId: serverId,
      totalMatches: matches,
      roles,
      heroIds,
      screenshot: { uri: values.screenshot.uri, mimeType: mime, fileSize: values.screenshot.fileSize ?? null },
    },
  };
}

const EXTENSIONS: Record<ScreenshotMime, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/**
 * Storage object name inside the private bucket: "<user id>/<timestamp>-<random>.<ext>".
 * The first folder must be the user id (storage RLS) and the file name stays within
 * [A-Za-z0-9._-] (database guard).
 */
export function verificationScreenshotPath(userId: string, mime: ScreenshotMime, now = new Date(), random = Math.random()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const suffix = Math.floor(random * 36 ** 6).toString(36).padStart(6, '0');
  return `${userId}/${stamp}-${suffix}.${EXTENSIONS[mime]}`;
}

export type VerificationSubmitError =
  | 'offline'
  | 'signed_out'
  | 'pending_exists'
  | 'account_taken'
  | 'upload_failed'
  | 'rejected_by_server'
  | 'unknown';

/** Server / storage error → stable code (raw server text is never shown to players). */
export function mapVerificationError(error: { code?: string | null; message?: string | null; statusCode?: string | number | null } | null | undefined): VerificationSubmitError {
  if (!error) return 'unknown';
  const message = (error.message ?? '').toLowerCase();
  if (/network|fetch failed|timed out|offline/.test(message)) return 'offline';
  if (error.code === '23505' || message.includes('player_verifications_one_pending_idx') || message.includes('duplicate key')) return 'pending_exists';
  if (message.includes('already verified by another player')) return 'account_taken';
  if (error.code === '23514' || error.code === '42501' || message.includes('violates')) return 'rejected_by_server';
  if (error.statusCode !== undefined && error.statusCode !== null && Number(error.statusCode) >= 400) return 'upload_failed';
  return 'unknown';
}
