/** Achievements catalogue (migration 018). Pure validation shared by the admin actions and tests. */

export const ACHIEVEMENT_CATEGORIES = ['general', 'tournament', 'community', 'draft', 'knowledge', 'season'] as const;
export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];

/** Same caps as the database checks: rewards are earn-only Coins + XP. */
export const ACHIEVEMENT_REWARD_MAX = 10000;

export interface AchievementInput {
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  category: string;
  iconUrl?: string;
  coinsReward: number;
  xpReward: number;
  sortOrder: number;
}

export interface ValidAchievementInput {
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  category: AchievementCategory;
  iconUrl: string | null;
  coinsReward: number;
  xpReward: number;
  sortOrder: number;
}

export type AchievementError =
  | 'bad_slug'
  | 'bad_title'
  | 'bad_category'
  | 'bad_icon_url'
  | 'bad_coins'
  | 'bad_xp'
  | 'bad_sort_order';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isReward = (n: number) => Number.isInteger(n) && n >= 0 && n <= ACHIEVEMENT_REWARD_MAX;

export function validateAchievementInput(
  input: AchievementInput,
): { ok: true; data: ValidAchievementInput } | { ok: false; error: AchievementError } {
  const slug = input.slug.trim().toLowerCase();
  if (!SLUG.test(slug) || slug.length < 3 || slug.length > 64) return { ok: false, error: 'bad_slug' };
  const titleAr = input.titleAr.trim();
  const titleEn = input.titleEn.trim();
  if (titleAr.length < 2 || titleEn.length < 2 || titleAr.length > 80 || titleEn.length > 80) return { ok: false, error: 'bad_title' };
  if (!(ACHIEVEMENT_CATEGORIES as readonly string[]).includes(input.category)) return { ok: false, error: 'bad_category' };
  const iconUrl = input.iconUrl?.trim() || null;
  if (iconUrl !== null && (!/^https:\/\/\S+$/.test(iconUrl) || iconUrl.length > 500)) return { ok: false, error: 'bad_icon_url' };
  if (!isReward(input.coinsReward)) return { ok: false, error: 'bad_coins' };
  if (!isReward(input.xpReward)) return { ok: false, error: 'bad_xp' };
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > 10000) return { ok: false, error: 'bad_sort_order' };
  const descriptionAr = input.descriptionAr?.trim() || null;
  const descriptionEn = input.descriptionEn?.trim() || null;
  return {
    ok: true,
    data: {
      slug,
      titleAr,
      titleEn,
      descriptionAr,
      descriptionEn,
      category: input.category as AchievementCategory,
      iconUrl,
      coinsReward: input.coinsReward,
      xpReward: input.xpReward,
      sortOrder: input.sortOrder,
    },
  };
}

/** Localized description for the database (both languages, or null when neither is given). */
export function descriptionJson(v: Pick<ValidAchievementInput, 'descriptionAr' | 'descriptionEn'>): { ar: string; en: string } | null {
  if (!v.descriptionAr && !v.descriptionEn) return null;
  return { ar: v.descriptionAr ?? v.descriptionEn ?? '', en: v.descriptionEn ?? v.descriptionAr ?? '' };
}

/** Parses a number field from a form; empty means the given default. */
export function formInt(raw: FormDataEntryValue | null, fallback: number): number {
  const s = String(raw ?? '').trim();
  if (s === '') return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : Number.NaN;
}
