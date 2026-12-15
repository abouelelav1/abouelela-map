import { LANES, type Lane } from '@abouelela/shared';
import { z } from 'zod';

import { checkLocalized, fieldErrorsFrom, type FieldErrors, type Localized } from '@/lib/forms';

/**
 * Editorial & community builds domain: raw form values ⇄ validated input ⇄ `public.builds` + `public.build_items`.
 */

export const BUILD_SLOTS = 6 as const;
export const BUILD_LIMITS = {
  title: 80,
  notes: 800,
} as const;

export interface BuildFormValues {
  heroId: string;
  titleEn: string;
  titleAr: string;
  notesEn: string;
  notesAr: string;
  lane: string;
  emblemId: string;
  battleSpellId: string;
  itemIds: [string, string, string, string, string, string];
  gameVersionId: string;
  isPublic: boolean;
}

export interface BuildInput {
  heroId: string;
  title: Localized;
  notes: Localized | null;
  lane: Lane | null;
  emblemId: string | null;
  battleSpellId: string | null;
  itemIds: [string, string, string, string, string, string];
  gameVersionId: string;
  isPublic: boolean;
}

export interface BuildItemRow {
  slot: number;
  item_id: string;
}

export interface BuildRow {
  id: string;
  hero_id: string;
  author_id: string | null;
  title: Partial<Localized>;
  notes: Partial<Localized> | null;
  lane: Lane | null;
  emblem_id: string | null;
  emblem_talent_ids: string[];
  battle_spell_id: string | null;
  is_public: boolean;
  data_source: 'editorial' | 'community';
  game_version_id: string;
  created_at: string;
  updated_at: string;
  build_items: BuildItemRow[];
}

export interface BuildWrite {
  hero_id: string;
  author_id: null;
  title: Localized;
  notes: Localized | null;
  lane: Lane | null;
  emblem_id: string | null;
  battle_spell_id: string | null;
  is_public: boolean;
  data_source: 'editorial';
  game_version_id: string;
}

export interface BuildFilters {
  heroId: string | null;
  source: 'all' | 'editorial' | 'community';
}

export function emptyBuildValues(gameVersionId = ''): BuildFormValues {
  return {
    heroId: '',
    titleEn: '',
    titleAr: '',
    notesEn: '',
    notesAr: '',
    lane: '',
    emblemId: '',
    battleSpellId: '',
    itemIds: ['', '', '', '', '', ''],
    gameVersionId,
    isPublic: true,
  };
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? '');

export function readBuildForm(fd: FormData): BuildFormValues {
  const itemIds: [string, string, string, string, string, string] = [
    str(fd, 'item_1').trim().toLowerCase(),
    str(fd, 'item_2').trim().toLowerCase(),
    str(fd, 'item_3').trim().toLowerCase(),
    str(fd, 'item_4').trim().toLowerCase(),
    str(fd, 'item_5').trim().toLowerCase(),
    str(fd, 'item_6').trim().toLowerCase(),
  ];

  return {
    heroId: str(fd, 'hero_id').trim().toLowerCase(),
    titleEn: str(fd, 'title_en'),
    titleAr: str(fd, 'title_ar'),
    notesEn: str(fd, 'notes_en'),
    notesAr: str(fd, 'notes_ar'),
    lane: str(fd, 'lane').trim(),
    emblemId: str(fd, 'emblem_id').trim().toLowerCase(),
    battleSpellId: str(fd, 'battle_spell_id').trim().toLowerCase(),
    itemIds,
    gameVersionId: str(fd, 'game_version_id').trim(),
    isPublic: fd.get('is_public') === 'on',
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

const optionalSlug = z.string().refine((v) => v === '' || (SLUG.test(v) && v.length <= 64), { error: 'invalid_choice' });

const buildValuesSchema = z.object({
  heroId: z
    .string()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => SLUG.test(v) && v.length <= 64, { error: 'invalid_choice' }),
  title: checkLocalized(BUILD_LIMITS.title),
  notes: optionalLocalized(BUILD_LIMITS.notes),
  lane: z.union([z.literal(''), z.enum(LANES)], { error: 'invalid_choice' }),
  emblemId: optionalSlug,
  battleSpellId: optionalSlug,
  itemIds: z
    .tuple([z.string(), z.string(), z.string(), z.string(), z.string(), z.string()])
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      let missing = false;
      for (let i = 0; i < items.length; i++) {
        const id = items[i] ?? '';
        if (!id) {
          missing = true;
          ctx.addIssue({ code: 'custom', path: [i], message: 'required' });
        } else if (!SLUG.test(id) || id.length > 64) {
          ctx.addIssue({ code: 'custom', path: [i], message: 'invalid_choice' });
        } else if (seen.has(id)) {
          ctx.addIssue({ code: 'custom', path: [i], message: 'duplicate_items' });
        } else {
          seen.add(id);
        }
      }
      if (missing) {
        ctx.addIssue({ code: 'custom', path: [], message: 'select_items' });
      }
    }),
  gameVersionId: z
    .string()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => VERSION_ID.test(v), { error: 'invalid_choice' }),
});

export type BuildValidation = { ok: true; value: BuildInput } | { ok: false; errors: FieldErrors };

export function validateBuildForm(values: BuildFormValues): BuildValidation {
  const parsed = buildValuesSchema.safeParse({
    heroId: values.heroId,
    title: { en: values.titleEn, ar: values.titleAr },
    notes: { en: values.notesEn, ar: values.notesAr },
    lane: values.lane,
    emblemId: values.emblemId,
    battleSpellId: values.battleSpellId,
    itemIds: values.itemIds,
    gameVersionId: values.gameVersionId,
  });

  if (!parsed.success) return { ok: false, errors: fieldErrorsFrom(parsed.error) };
  const v = parsed.data;
  return {
    ok: true,
    value: {
      heroId: v.heroId,
      title: v.title,
      notes: v.notes.en ? v.notes : null,
      lane: v.lane === '' ? null : v.lane,
      emblemId: v.emblemId === '' ? null : v.emblemId,
      battleSpellId: v.battleSpellId === '' ? null : v.battleSpellId,
      itemIds: v.itemIds,
      gameVersionId: v.gameVersionId,
      isPublic: values.isPublic,
    },
  };
}

export function toBuildWrite(input: BuildInput): { build: BuildWrite; items: BuildItemRow[] } {
  return {
    build: {
      hero_id: input.heroId,
      author_id: null,
      title: input.title,
      notes: input.notes,
      lane: input.lane,
      emblem_id: input.emblemId,
      battle_spell_id: input.battleSpellId,
      is_public: input.isPublic,
      data_source: 'editorial',
      game_version_id: input.gameVersionId,
    },
    items: input.itemIds.map((item_id, idx) => ({ slot: idx + 1, item_id })),
  };
}

export function orderedItemIds(items: readonly BuildItemRow[]): [string, string, string, string, string, string] {
  const bySlot = new Map(items.map((it) => [it.slot, it.item_id]));
  return [
    bySlot.get(1) ?? '',
    bySlot.get(2) ?? '',
    bySlot.get(3) ?? '',
    bySlot.get(4) ?? '',
    bySlot.get(5) ?? '',
    bySlot.get(6) ?? '',
  ];
}

export function buildRowToValues(row: BuildRow): BuildFormValues {
  return {
    heroId: row.hero_id,
    titleEn: row.title?.en ?? '',
    titleAr: row.title?.ar ?? '',
    notesEn: row.notes?.en ?? '',
    notesAr: row.notes?.ar ?? '',
    lane: row.lane ?? '',
    emblemId: row.emblem_id ?? '',
    battleSpellId: row.battle_spell_id ?? '',
    itemIds: orderedItemIds(row.build_items ?? []),
    gameVersionId: row.game_version_id,
    isPublic: row.is_public,
  };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function parseBuildFilters(params: Record<string, string | string[] | undefined>): BuildFilters {
  const rawHero = one(params.hero).trim().toLowerCase();
  const rawSource = one(params.source).trim();
  const source = rawSource === 'editorial' || rawSource === 'community' ? rawSource : 'all';
  return { heroId: SLUG.test(rawHero) ? rawHero : null, source };
}

export function filterBuilds(rows: readonly BuildRow[], filters: BuildFilters): BuildRow[] {
  return rows.filter((row) => {
    if (filters.heroId && row.hero_id !== filters.heroId) return false;
    if (filters.source !== 'all' && row.data_source !== filters.source) return false;
    return true;
  });
}
