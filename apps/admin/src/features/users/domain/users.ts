/**
 * Admin user management: list filters, form validation and gift notifications.
 * Every rule here is enforced again by the database (migration 021); this layer only gives the
 * admin a clear message before a round trip.
 */
import type { NotificationPayload } from '@/features/notifications/domain/notifications';

export const USER_FILTERS = ['all', 'suspended', 'new', 'verified', 'admins'] as const;
export type UserFilter = (typeof USER_FILTERS)[number];

export const USERS_PAGE_SIZE = 25;
export const WALLET_ADJUST_MAX = 100_000;
export const SUSPENSION_MAX_DAYS = 3650;

export type FieldResult<T> = { ok: true; data: T } | { ok: false; error: UserActionError };

export const USER_ACTION_ERRORS = [
  'bad_reason',
  'bad_amount',
  'bad_name',
  'bad_country',
  'bad_days',
  'bad_hours',
  'bad_item',
  'staff_only',
  'admin_target',
  'paid_item',
  'insufficient',
  'not_found',
  'forbidden',
  'invalid',
  'network',
  'unknown',
] as const;
export type UserActionError = (typeof USER_ACTION_ERRORS)[number];

export function parseFilter(raw: unknown): UserFilter {
  return typeof raw === 'string' && (USER_FILTERS as readonly string[]).includes(raw) ? (raw as UserFilter) : 'all';
}

export function parsePage(raw: unknown): number {
  const n = typeof raw === 'string' ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(n) && n >= 1 && n <= 10_000 ? n : 1;
}

export function pageCount(total: number, size = USERS_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / size));
}

/** Search text: trimmed, at most 100 characters, empty means "no search". */
export function normalizeQuery(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().slice(0, 100) : '';
}

function intOrZero(raw: unknown): number | null {
  const text = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw);
  if (text === '') return 0;
  if (!/^\d+$/.test(text)) return null;
  return Number.parseInt(text, 10);
}

export function validateReason(raw: unknown): FieldResult<string> {
  const reason = typeof raw === 'string' ? raw.trim() : '';
  return reason.length >= 3 && reason.length <= 200 ? { ok: true, data: reason } : { ok: false, error: 'bad_reason' };
}

export interface WalletAdjustInput {
  direction: string;
  coins: unknown;
  xp: unknown;
  reason: unknown;
}

/** Amounts are typed as positive numbers; "deduct" turns them negative. */
export function validateWalletAdjust(input: WalletAdjustInput): FieldResult<{ coins: number; xp: number; reason: string }> {
  const coins = intOrZero(input.coins);
  const xp = intOrZero(input.xp);
  if (coins === null || xp === null) return { ok: false, error: 'bad_amount' };
  if (coins === 0 && xp === 0) return { ok: false, error: 'bad_amount' };
  if (coins > WALLET_ADJUST_MAX || xp > WALLET_ADJUST_MAX) return { ok: false, error: 'bad_amount' };
  const reason = validateReason(input.reason);
  if (!reason.ok) return reason;
  const sign = input.direction === 'deduct' ? -1 : 1;
  return { ok: true, data: { coins: sign * coins, xp: sign * xp, reason: reason.data } };
}

export function validateSuspension(input: {
  suspend: string;
  days: unknown;
  reason: unknown;
}): FieldResult<{ suspend: boolean; days: number | null; reason: string }> {
  const suspend = input.suspend === 'true';
  let days: number | null = null;
  if (suspend) {
    const parsed = intOrZero(input.days);
    if (parsed === null || parsed > SUSPENSION_MAX_DAYS) return { ok: false, error: 'bad_days' };
    days = parsed === 0 ? null : parsed;
  }
  const reason = validateReason(input.reason);
  if (!reason.ok) return reason;
  return { ok: true, data: { suspend, days, reason: reason.data } };
}

export function validateProfileEdit(input: {
  displayName: unknown;
  countryCode: unknown;
  clearAvatar: unknown;
  reason: unknown;
}): FieldResult<{ displayName: string; countryCode: string; clearAvatar: boolean; reason: string }> {
  const displayName = typeof input.displayName === 'string' ? input.displayName.trim() : '';
  if (displayName.length < 2 || displayName.length > 32) return { ok: false, error: 'bad_name' };
  const countryCode = typeof input.countryCode === 'string' ? input.countryCode.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(countryCode)) return { ok: false, error: 'bad_country' };
  const reason = validateReason(input.reason);
  if (!reason.ok) return reason;
  return {
    ok: true,
    data: { displayName, countryCode, clearAvatar: input.clearAvatar === 'on' || input.clearAvatar === 'true', reason: reason.data },
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

/** Idempotency keys come from the form (generated when the page rendered), so a double submit pays once. */
export function isIdempotencyKey(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v);
}

export interface DbErrorLike {
  code?: string | null;
  hint?: string | null;
  message?: string | null;
}

/** Database errors from the 021 functions → stable codes the page translates. */
export function userActionError(error: DbErrorLike | null | undefined): UserActionError {
  if (!error) return 'unknown';
  const hint = error.hint ?? '';
  if ((USER_ACTION_ERRORS as readonly string[]).includes(hint)) return hint as UserActionError;
  const message = error.message ?? '';
  if (/insufficient (coins|xp)/i.test(message)) return 'insufficient';
  if (/not found/i.test(message) || error.code === 'P0002') return 'not_found';
  if (error.code === '42501' || /not allowed/i.test(message)) return 'forbidden';
  if (error.code === '23514' || error.code === '22P02') return 'invalid';
  if (/fetch failed|network|ECONNREFUSED|ETIMEDOUT/i.test(message)) return 'network';
  return 'unknown';
}

// ---------------------------------------------------------------------------------------
// Player-facing gift notifications (in-app inbox + push)
// ---------------------------------------------------------------------------------------

export function walletGiftPayload(coins: number, xp: number): NotificationPayload | null {
  if (coins <= 0 && xp <= 0) return null; // deductions are not announced as gifts
  const partsAr: string[] = [];
  const partsEn: string[] = [];
  if (coins > 0) {
    partsAr.push(`${coins} Coins`);
    partsEn.push(`${coins} Coins`);
  }
  if (xp > 0) {
    partsAr.push(`${xp} XP`);
    partsEn.push(`${xp} XP`);
  }
  return {
    kind: 'gift',
    title: { ar: 'وصلتلك هدية 🎁', en: 'You got a gift 🎁' },
    body: { ar: `فريق MOBA PRO بعتلك ${partsAr.join(' و ')}.`, en: `The MOBA PRO team sent you ${partsEn.join(' and ')}.` },
    route: '/account',
  };
}

export function cosmeticGiftPayload(nameAr: string, nameEn: string): NotificationPayload {
  return {
    kind: 'gift',
    title: { ar: 'وصلتلك هدية 🎁', en: 'You got a gift 🎁' },
    body: { ar: `فريق MOBA PRO هداك «${nameAr}». البسه من الكوزمتكس.`, en: `The MOBA PRO team gave you "${nameEn}". Equip it from Cosmetics.` },
    route: '/cosmetics',
  };
}

/** One message for everything that was sent together. */
export function cosmeticGiftsPayload(items: readonly { name_ar: string; name_en: string }[]): NotificationPayload | null {
  if (items.length === 0) return null;
  if (items.length === 1) return cosmeticGiftPayload(items[0]!.name_ar, items[0]!.name_en);
  const some = (names: string[], more: string) => names.slice(0, 3).join(more === 'و' ? '، ' : ', ') + (names.length > 3 ? (more === 'و' ? ` و${names.length - 3} كمان` : ` and ${names.length - 3} more`) : '');
  return {
    kind: 'gift',
    title: { ar: `وصلتلك ${items.length} هدايا 🎁`, en: `You got ${items.length} gifts 🎁` },
    body: { ar: `فريق MOBA PRO هداك: ${some(items.map((i) => i.name_ar), 'و')}. البسهم من المتجر.`, en: `The MOBA PRO team gave you: ${some(items.map((i) => i.name_en), 'and')}. Equip them from the shop.` },
    route: '/cosmetics',
  };
}

/** The items ticked in the gift list: valid ids, each once; null when there is none or too many. */
export const GIFTS_MAX = 100;
export function parseGiftIds(raw: readonly unknown[]): string[] | null {
  const ids = [...new Set(raw)];
  return ids.length > 0 && ids.length <= GIFTS_MAX && ids.every(isUuid) ? (ids as string[]) : null;
}

export function achievementGiftPayload(titleAr: string, titleEn: string): NotificationPayload {
  return {
    kind: 'gift',
    title: { ar: 'إنجاز جديد 🏆', en: 'New achievement 🏆' },
    body: { ar: `اتمنحلك إنجاز «${titleAr}» ومكافأته.`, en: `You were awarded "${titleEn}" and its reward.` },
    route: '/achievements',
  };
}

export function suspensionPayload(suspend: boolean, days: number | null): NotificationPayload {
  if (!suspend) {
    return {
      kind: 'account_notice',
      title: { ar: 'حسابك رجع يشتغل', en: 'Your account is active again' },
      body: { ar: 'اتشال الإيقاف عن حسابك. أهلاً بيك تاني!', en: 'The suspension on your account was lifted. Welcome back!' },
      route: '/account',
    };
  }
  return {
    kind: 'account_notice',
    title: { ar: 'حسابك موقوف', en: 'Your account is suspended' },
    body: {
      ar: days
        ? `حسابك موقوف ${days} يوم. لو شايف إن فيه غلط ابعتلنا من الدعم الفني.`
        : 'حسابك موقوف لحد ما الفريق يراجعه. لو شايف إن فيه غلط ابعتلنا من الدعم الفني.',
      en: days
        ? `Your account is suspended for ${days} days. If you think this is a mistake, contact Support.`
        : 'Your account is suspended until the team reviews it. If you think this is a mistake, contact Support.',
    },
    route: '/support',
  };
}
