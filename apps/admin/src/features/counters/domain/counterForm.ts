import { z } from 'zod';

import { checkLocalized, fieldErrorsFrom, type FieldErrors, type Localized } from '@/lib/forms';

/**
 * Hero counter matchup domain: raw form values ⇄ validated input ⇄ `public.hero_counters` row.
 */

export const COUNTER_DATA_SOURCES = ['editorial', 'community'] as const;
export type CounterDataSource = (typeof COUNTER_DATA_SOURCES)[number];

export const COUNTER_LIMITS = {
  reason: 600,
  mistakes: 600,
} as const;

export interface CounterFormValues {
  heroId: string;
  counterHeroId: string;
  effectiveness: string;
  reasonEn: string;
  reasonAr: string;
  mistakesEn: string;
  mistakesAr: string;
  dataSource: string;
  gameVersionId: string;
  isPublished: boolean;
}

export interface CounterInput {
  heroId: string;
  counterHeroId: string;
  effectiveness: number;
  reason: Localized;
  mistakesToAvoid: Localized | null;
  dataSource: CounterDataSource;
  gameVersionId: string;
  isPublished: boolean;
}

export interface CounterRow {
  id: string;
  hero_id: string;
  counter_hero_id: string;
  effectiveness: number;
  reason: Localized;
  key_skill_ids: string[];
  recommended_item_ids: string[];
  mistakes_to_avoid: Localized | null;
  data_source: CounterDataSource;
  game_version_id: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export type CounterWrite = Omit<CounterRow, 'id' | 'key_skill_ids' | 'recommended_item_ids' | 'created_at' | 'updated_at'>;

export interface CounterFilters {
  heroId: string | null;
}

export function emptyCounterValues(gameVersionId = ''): CounterFormValues {
  return {
    heroId: '',
    counterHeroId: '',
    effectiveness: '70',
    reasonEn: '',
    reasonAr: '',
    mistakesEn: '',
    mistakesAr: '',
    dataSource: 'editorial',
    gameVersionId,
    isPublished: true,
  };
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? '');

export function readCounterForm(fd: FormData): CounterFormValues {
  return {
    heroId: str(fd, 'hero_id').trim().toLowerCase(),
    counterHeroId: str(fd, 'counter_hero_id').trim().toLowerCase(),
    effectiveness: str(fd, 'effectiveness').trim(),
    reasonEn: str(fd, 'reason_en'),
    reasonAr: str(fd, 'reason_ar'),
    mistakesEn: str(fd, 'mistakes_en'),
    mistakesAr: str(fd, 'mistakes_ar'),
    dataSource: str(fd, 'data_source').trim(),
    gameVersionId: str(fd, 'game_version_id').trim(),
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

const counterValuesSchema = z
  .object({
    heroId: z
      .string()
      .refine((v) => v !== '', { error: 'required', abort: true })
      .refine((v) => SLUG.test(v) && v.length <= 64, { error: 'invalid_choice' }),
    counterHeroId: z
      .string()
      .refine((v) => v !== '', { error: 'required', abort: true })
      .refine((v) => SLUG.test(v) && v.length <= 64, { error: 'invalid_choice' }),
    effectiveness: z
      .string()
      .trim()
      .refine((v) => v !== '', { error: 'required', abort: true })
      .refine((v) => /^-?\d+$/.test(v), { error: 'invalid_number', abort: true })
      .transform(Number)
      .refine((n) => n >= 0 && n <= 100, { error: 'out_of_range' }),
    reason: checkLocalized(COUNTER_LIMITS.reason),
    mistakesToAvoid: optionalLocalized(COUNTER_LIMITS.mistakes),
    dataSource: z.enum(COUNTER_DATA_SOURCES, { error: 'invalid_choice' }),
    gameVersionId: z
      .string()
      .refine((v) => v !== '', { error: 'required', abort: true })
      .refine((v) => VERSION_ID.test(v), { error: 'invalid_choice' }),
  })
  .superRefine((val, ctx) => {
    if (val.heroId && val.counterHeroId && val.heroId === val.counterHeroId) {
      ctx.addIssue({ code: 'custom', path: ['counterHeroId'], message: 'same_hero' });
    }
  });

export type CounterValidation = { ok: true; value: CounterInput } | { ok: false; errors: FieldErrors };

export function validateCounterForm(values: CounterFormValues): CounterValidation {
  const parsed = counterValuesSchema.safeParse({
    heroId: values.heroId,
    counterHeroId: values.counterHeroId,
    effectiveness: values.effectiveness,
    reason: { en: values.reasonEn, ar: values.reasonAr },
    mistakesToAvoid: { en: values.mistakesEn, ar: values.mistakesAr },
    dataSource: values.dataSource,
    gameVersionId: values.gameVersionId,
  });

  if (!parsed.success) return { ok: false, errors: fieldErrorsFrom(parsed.error) };
  const v = parsed.data;
  return {
    ok: true,
    value: {
      heroId: v.heroId,
      counterHeroId: v.counterHeroId,
      effectiveness: v.effectiveness,
      reason: v.reason,
      mistakesToAvoid: v.mistakesToAvoid.en ? v.mistakesToAvoid : null,
      dataSource: v.dataSource,
      gameVersionId: v.gameVersionId,
      isPublished: values.isPublished,
    },
  };
}

export function toCounterWrite(input: CounterInput): CounterWrite {
  return {
    hero_id: input.heroId,
    counter_hero_id: input.counterHeroId,
    effectiveness: input.effectiveness,
    reason: input.reason,
    mistakes_to_avoid: input.mistakesToAvoid,
    data_source: input.dataSource,
    game_version_id: input.gameVersionId,
    is_published: input.isPublished,
  };
}

export function counterRowToValues(row: CounterRow): CounterFormValues {
  return {
    heroId: row.hero_id,
    counterHeroId: row.counter_hero_id,
    effectiveness: String(row.effectiveness),
    reasonEn: row.reason?.en ?? '',
    reasonAr: row.reason?.ar ?? '',
    mistakesEn: row.mistakes_to_avoid?.en ?? '',
    mistakesAr: row.mistakes_to_avoid?.ar ?? '',
    dataSource: row.data_source,
    gameVersionId: row.game_version_id,
    isPublished: row.is_published,
  };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function parseCounterFilters(params: Record<string, string | string[] | undefined>): CounterFilters {
  const rawHero = one(params.hero).trim().toLowerCase();
  return { heroId: SLUG.test(rawHero) ? rawHero : null };
}

export function filterCounters(rows: readonly CounterRow[], filters: CounterFilters): CounterRow[] {
  if (!filters.heroId) return [...rows];
  return rows.filter((r) => r.hero_id === filters.heroId || r.counter_hero_id === filters.heroId);
}
