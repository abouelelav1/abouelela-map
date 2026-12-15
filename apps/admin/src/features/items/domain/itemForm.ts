import { ITEM_CATEGORIES, STAT_KEYS, type ItemCategory, type StatKey, type StatValue } from '@abouelela/shared';
import { z } from 'zod';

import { checkLocalized, fieldErrorsFrom, type FieldErrors, type Localized } from '@/lib/forms';

/**
 * Item editor domain: raw form values ⇄ validated input ⇄ `public.items` row,
 * plus pure search & filter helpers for `/items`.
 */

export const ITEM_TIERS = [1, 2, 3] as const;
export type ItemTier = (typeof ITEM_TIERS)[number];

export const ITEM_STAT_UNITS = ['flat', 'percent'] as const;
export type ItemStatUnit = (typeof ITEM_STAT_UNITS)[number];

export const ITEM_LIMITS = {
  name: 60,
  passiveName: 60,
  passiveDescription: 600,
  guidance: 600,
  stats: 10,
  priceMax: 10000,
  imageUrl: 500,
} as const;

export interface ItemStatFormRow {
  stat: string;
  value: string;
  unit: string;
}

export interface ItemFormValues {
  id: string;
  nameEn: string;
  nameAr: string;
  category: string;
  tier: string;
  price: string;
  stats: ItemStatFormRow[];
  passiveNameEn: string;
  passiveNameAr: string;
  passiveDescriptionEn: string;
  passiveDescriptionAr: string;
  whenToBuyEn: string;
  whenToBuyAr: string;
  whenNotToBuyEn: string;
  whenNotToBuyAr: string;
  imageUrl: string;
  gameVersionId: string;
  isPublished: boolean;
}

export interface ItemPassive {
  name: Localized;
  description: Localized;
}

export interface ItemInput {
  id: string;
  name: Localized;
  category: ItemCategory;
  tier: ItemTier;
  price: number;
  stats: StatValue[];
  passive: ItemPassive | null;
  whenToBuy: Localized | null;
  whenNotToBuy: Localized | null;
  imageUrl: string | null;
  gameVersionId: string;
  isPublished: boolean;
}

export interface ItemRow {
  id: string;
  name: Localized;
  category: ItemCategory;
  tier: number;
  price: number;
  stats: StatValue[];
  passive: ItemPassive | null;
  when_to_buy: Localized | null;
  when_not_to_buy: Localized | null;
  alternative_item_ids: string[];
  image_url: string | null;
  data_source: 'editorial' | 'community';
  game_version_id: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export type ItemWrite = Omit<ItemRow, 'alternative_item_ids' | 'created_at' | 'updated_at'>;

export interface ItemListItem {
  id: string;
  name: Localized;
  category: ItemCategory;
  tier: number;
  price: number;
  stats: StatValue[];
  isPublished: boolean;
  gameVersionId: string;
  updatedAt: string;
}

export interface ItemFilters {
  q: string;
  category: ItemCategory | null;
  tier: ItemTier | null;
  status: 'all' | 'published' | 'draft';
}

export function emptyItemValues(gameVersionId = ''): ItemFormValues {
  return {
    id: '',
    nameEn: '',
    nameAr: '',
    category: 'attack',
    tier: '3',
    price: '0',
    stats: [],
    passiveNameEn: '',
    passiveNameAr: '',
    passiveDescriptionEn: '',
    passiveDescriptionAr: '',
    whenToBuyEn: '',
    whenToBuyAr: '',
    whenNotToBuyEn: '',
    whenNotToBuyAr: '',
    imageUrl: '',
    gameVersionId,
    isPublished: false,
  };
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? '');
const all = (fd: FormData, key: string) => fd.getAll(key).map((v) => String(v));

export function readItemForm(fd: FormData): ItemFormValues {
  const statKeys = all(fd, 'stat_key');
  const statValues = all(fd, 'stat_value');
  const statUnits = all(fd, 'stat_unit');

  return {
    id: str(fd, 'id').trim().toLowerCase(),
    nameEn: str(fd, 'name_en'),
    nameAr: str(fd, 'name_ar'),
    category: str(fd, 'category'),
    tier: str(fd, 'tier'),
    price: str(fd, 'price').trim(),
    stats: statKeys.map((stat, i) => ({
      stat,
      value: (statValues[i] ?? '').trim(),
      unit: statUnits[i] ?? 'flat',
    })),
    passiveNameEn: str(fd, 'passive_name_en'),
    passiveNameAr: str(fd, 'passive_name_ar'),
    passiveDescriptionEn: str(fd, 'passive_description_en'),
    passiveDescriptionAr: str(fd, 'passive_description_ar'),
    whenToBuyEn: str(fd, 'when_to_buy_en'),
    whenToBuyAr: str(fd, 'when_to_buy_ar'),
    whenNotToBuyEn: str(fd, 'when_not_to_buy_en'),
    whenNotToBuyAr: str(fd, 'when_not_to_buy_ar'),
    imageUrl: str(fd, 'image_url').trim(),
    gameVersionId: str(fd, 'game_version_id'),
    isPublished: fd.get('is_published') === 'on',
  };
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VERSION_ID = /^[0-9]+(\.[0-9]+){1,3}$/;

const optionalLocalized = (max: number) =>
  z.object({ en: z.string().trim(), ar: z.string().trim() }).superRefine((val, ctx) => {
    const hasEn = val.en.length > 0;
    const hasAr = val.ar.length > 0;
    if (!hasEn && !hasAr) return;
    if (!hasEn) ctx.addIssue({ code: 'custom', path: ['en'], message: 'required' });
    else if (val.en.length > max) ctx.addIssue({ code: 'custom', path: ['en'], message: 'too_long' });
    if (!hasAr) ctx.addIssue({ code: 'custom', path: ['ar'], message: 'required' });
    else if (val.ar.length > max) ctx.addIssue({ code: 'custom', path: ['ar'], message: 'too_long' });
  });

const itemValuesSchema = z.object({
  id: z
    .string()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => SLUG.test(v) && v.length <= 64, { error: 'invalid_slug' }),
  name: checkLocalized(ITEM_LIMITS.name),
  category: z.enum(ITEM_CATEGORIES, { error: 'invalid_choice' }),
  tier: z
    .string()
    .trim()
    .refine((v) => v === '1' || v === '2' || v === '3', { error: 'invalid_choice' })
    .transform((v) => Number(v) as ItemTier),
  price: z
    .string()
    .trim()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => /^\d+$/.test(v), { error: 'invalid_number', abort: true })
    .transform(Number)
    .refine((n) => n >= 0 && n <= ITEM_LIMITS.priceMax, { error: 'out_of_range' }),
  stats: z
    .array(
      z.object({
        stat: z.enum(STAT_KEYS, { error: 'invalid_choice' }),
        value: z
          .string()
          .trim()
          .refine((v) => v !== '', { error: 'required', abort: true })
          .refine((v) => /^-?\d+(\.\d{1,2})?$/.test(v), { error: 'invalid_number', abort: true })
          .transform(Number),
        unit: z.enum(ITEM_STAT_UNITS, { error: 'invalid_choice' }),
      }),
    )
    .max(ITEM_LIMITS.stats, { error: 'too_many' }),
  passive: z
    .object({
      name: z.object({ en: z.string().trim(), ar: z.string().trim() }),
      description: z.object({ en: z.string().trim(), ar: z.string().trim() }),
    })
    .superRefine((p, ctx) => {
      const anyFilled = p.name.en || p.name.ar || p.description.en || p.description.ar;
      if (!anyFilled) return;
      if (!p.name.en) ctx.addIssue({ code: 'custom', path: ['name', 'en'], message: 'required' });
      else if (p.name.en.length > ITEM_LIMITS.passiveName) ctx.addIssue({ code: 'custom', path: ['name', 'en'], message: 'too_long' });
      if (!p.name.ar) ctx.addIssue({ code: 'custom', path: ['name', 'ar'], message: 'required' });
      else if (p.name.ar.length > ITEM_LIMITS.passiveName) ctx.addIssue({ code: 'custom', path: ['name', 'ar'], message: 'too_long' });
      if (!p.description.en) ctx.addIssue({ code: 'custom', path: ['description', 'en'], message: 'required' });
      else if (p.description.en.length > ITEM_LIMITS.passiveDescription) ctx.addIssue({ code: 'custom', path: ['description', 'en'], message: 'too_long' });
      if (!p.description.ar) ctx.addIssue({ code: 'custom', path: ['description', 'ar'], message: 'required' });
      else if (p.description.ar.length > ITEM_LIMITS.passiveDescription) ctx.addIssue({ code: 'custom', path: ['description', 'ar'], message: 'too_long' });
    }),
  whenToBuy: optionalLocalized(ITEM_LIMITS.guidance),
  whenNotToBuy: optionalLocalized(ITEM_LIMITS.guidance),
  imageUrl: z
    .string()
    .refine((v) => v === '' || (/^https:\/\/[^\s]+$/.test(v) && URL.canParse(v)), { error: 'invalid_url' })
    .refine((v) => v.length <= ITEM_LIMITS.imageUrl, { error: 'too_long' }),
  gameVersionId: z
    .string()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => VERSION_ID.test(v), { error: 'invalid_choice' }),
});

export type ItemValidation = { ok: true; value: ItemInput } | { ok: false; errors: FieldErrors };

export function validateItemForm(values: ItemFormValues): ItemValidation {
  const stats = values.stats.filter((s) => s.stat.trim() !== '' || s.value.trim() !== '');

  const parsed = itemValuesSchema.safeParse({
    id: values.id,
    name: { en: values.nameEn, ar: values.nameAr },
    category: values.category,
    tier: values.tier,
    price: values.price,
    stats,
    passive: {
      name: { en: values.passiveNameEn, ar: values.passiveNameAr },
      description: { en: values.passiveDescriptionEn, ar: values.passiveDescriptionAr },
    },
    whenToBuy: { en: values.whenToBuyEn, ar: values.whenToBuyAr },
    whenNotToBuy: { en: values.whenNotToBuyEn, ar: values.whenNotToBuyAr },
    imageUrl: values.imageUrl,
    gameVersionId: values.gameVersionId,
  });

  if (!parsed.success) return { ok: false, errors: fieldErrorsFrom(parsed.error) };
  const v = parsed.data;
  const hasPassive = Boolean(v.passive.name.en && v.passive.name.ar && v.passive.description.en && v.passive.description.ar);

  return {
    ok: true,
    value: {
      id: v.id,
      name: v.name,
      category: v.category,
      tier: v.tier,
      price: v.price,
      stats: v.stats.map((s) => ({ stat: s.stat as StatKey, value: s.value, unit: s.unit })),
      passive: hasPassive ? { name: v.passive.name, description: v.passive.description } : null,
      whenToBuy: v.whenToBuy.en ? v.whenToBuy : null,
      whenNotToBuy: v.whenNotToBuy.en ? v.whenNotToBuy : null,
      imageUrl: v.imageUrl === '' ? null : v.imageUrl,
      gameVersionId: v.gameVersionId,
      isPublished: values.isPublished,
    },
  };
}

export function toItemWrite(input: ItemInput): ItemWrite {
  return {
    id: input.id,
    name: input.name,
    category: input.category,
    tier: input.tier,
    price: input.price,
    stats: input.stats,
    passive: input.passive,
    when_to_buy: input.whenToBuy,
    when_not_to_buy: input.whenNotToBuy,
    image_url: input.imageUrl,
    data_source: 'editorial',
    game_version_id: input.gameVersionId,
    is_published: input.isPublished,
  };
}

export function itemRowToValues(row: ItemRow): ItemFormValues {
  return {
    id: row.id,
    nameEn: row.name?.en ?? '',
    nameAr: row.name?.ar ?? '',
    category: row.category,
    tier: String(row.tier),
    price: String(row.price),
    stats: (Array.isArray(row.stats) ? row.stats : []).map((s) => ({
      stat: s.stat,
      value: String(s.value),
      unit: s.unit,
    })),
    passiveNameEn: row.passive?.name?.en ?? '',
    passiveNameAr: row.passive?.name?.ar ?? '',
    passiveDescriptionEn: row.passive?.description?.en ?? '',
    passiveDescriptionAr: row.passive?.description?.ar ?? '',
    whenToBuyEn: row.when_to_buy?.en ?? '',
    whenToBuyAr: row.when_to_buy?.ar ?? '',
    whenNotToBuyEn: row.when_not_to_buy?.en ?? '',
    whenNotToBuyAr: row.when_not_to_buy?.ar ?? '',
    imageUrl: row.image_url ?? '',
    gameVersionId: row.game_version_id,
    isPublished: row.is_published,
  };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function parseItemFilters(params: Record<string, string | string[] | undefined>): ItemFilters {
  const q = one(params.q).trim().slice(0, 60);
  const rawCategory = one(params.category);
  const category = (ITEM_CATEGORIES as readonly string[]).includes(rawCategory) ? (rawCategory as ItemCategory) : null;
  const rawTier = one(params.tier);
  const tier = rawTier === '1' || rawTier === '2' || rawTier === '3' ? (Number(rawTier) as ItemTier) : null;
  const rawStatus = one(params.status);
  const status = rawStatus === 'published' || rawStatus === 'draft' ? rawStatus : 'all';
  return { q, category, tier, status };
}

export function hasActiveItemFilters(filters: ItemFilters): boolean {
  return Boolean(filters.q || filters.category || filters.tier || filters.status !== 'all');
}

export function filterItems(items: readonly ItemListItem[], filters: ItemFilters): ItemListItem[] {
  const needle = filters.q.toLowerCase();
  return items.filter((item) => {
    if (filters.category && item.category !== filters.category) return false;
    if (filters.tier && item.tier !== filters.tier) return false;
    if (filters.status === 'published' && !item.isPublished) return false;
    if (filters.status === 'draft' && item.isPublished) return false;
    if (needle) {
      const hay = `${item.id} ${item.name.en} ${item.name.ar}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}
