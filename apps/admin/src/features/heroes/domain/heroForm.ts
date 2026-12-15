import { DIFFICULTIES, GAME_PHASES, HERO_ROLES, LANES, SKILL_SLOTS, type Difficulty, type GamePhase, type HeroRole, type Lane, type SkillSlot } from '@abouelela/shared';
import { z } from 'zod';

import { checkLocalized, fieldErrorsFrom, type FieldErrors, type Localized } from '@/lib/forms';

/**
 * Hero editor domain: raw form values ⇄ validated input ⇄ `public.heroes` row.
 * Pure (no Supabase, no React) so every rule is unit-tested. Limits mirror the database
 * checks in migrations 001 / 004 / 008 plus editorial length limits.
 */

export const RATING_KEYS = ['durability', 'offense', 'control', 'mobility', 'support'] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

/** Level-1 base stats (optional), named like the shared `STAT_KEYS`. */
export const BASE_STAT_KEYS = ['hp', 'mana', 'physical_attack', 'physical_defense', 'magic_defense', 'attack_speed', 'movement_speed'] as const;
export type BaseStatKey = (typeof BASE_STAT_KEYS)[number];

export const TIERS = ['S', 'A', 'B', 'C'] as const;
export type Tier = (typeof TIERS)[number];

export const HERO_LIMITS = {
  name: 40,
  title: 60,
  overview: 1200,
  tip: 600,
  specialty: 32,
  specialties: 6,
  comboDescription: 300,
  combos: 6,
  comboSlots: 6,
  baseStatMax: 99999,
} as const;

export interface HeroFormValues {
  id: string;
  nameEn: string;
  nameAr: string;
  titleEn: string;
  titleAr: string;
  overviewEn: string;
  overviewAr: string;
  roles: string[];
  lanes: string[];
  difficulty: string;
  tier: string;
  isMeta: boolean;
  isPublished: boolean;
  specialties: { en: string; ar: string }[];
  ratings: Record<RatingKey, string>;
  baseStats: Record<BaseStatKey, string>;
  tips: Record<GamePhase, { en: string; ar: string }>;
  combos: { sequence: string[]; en: string; ar: string }[];
  emblems: string[];
  spells: string[];
  imageUrl: string;
  gameVersionId: string;
}

export interface HeroInput {
  id: string;
  name: Localized;
  title: Localized;
  overview: Localized;
  roles: HeroRole[];
  lanes: Lane[];
  difficulty: Difficulty;
  tier: Tier | null;
  isMeta: boolean;
  isPublished: boolean;
  specialties: Localized[];
  ratings: Record<RatingKey, number>;
  baseStats: Partial<Record<BaseStatKey, number>>;
  phaseTips: Record<GamePhase, Localized>;
  combos: { sequence: SkillSlot[]; description: Localized }[];
  recommendedEmblemIds: string[];
  recommendedSpellIds: string[];
  imageUrl: string | null;
  gameVersionId: string;
}

/** Shape of `public.heroes` as the admin reads and writes it. */
export interface HeroRow {
  id: string;
  name: Localized;
  title: Localized;
  roles: HeroRole[];
  lanes: Lane[];
  difficulty: Difficulty;
  specialties: Localized[];
  overview: Localized;
  ratings: Partial<Record<RatingKey, number>>;
  base_stats: Partial<Record<BaseStatKey, number>>;
  phase_tips: Record<GamePhase, Localized>;
  combos: { sequence: SkillSlot[]; description: Localized }[];
  recommended_emblem_ids: string[];
  recommended_spell_ids: string[];
  tier: Tier | null;
  is_meta: boolean;
  image_url: string | null;
  data_source: 'editorial' | 'community' | 'reference';
  /** Migration 013: 'facts' heroes have no guide yet; saving the full form in the admin makes them 'full'. */
  editorial_status: 'full' | 'facts';
  translation_status: 'reviewed' | 'draft';
  game_version_id: string;
  is_published: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type HeroWrite = Omit<HeroRow, 'deleted_at' | 'created_at' | 'updated_at'>;

const blankPair = () => ({ en: '', ar: '' });

export function emptyHeroValues(gameVersionId = ''): HeroFormValues {
  return {
    id: '',
    nameEn: '',
    nameAr: '',
    titleEn: '',
    titleAr: '',
    overviewEn: '',
    overviewAr: '',
    roles: [],
    lanes: [],
    difficulty: 'medium',
    tier: '',
    isMeta: false,
    isPublished: false,
    specialties: [],
    ratings: { durability: '50', offense: '50', control: '50', mobility: '50', support: '50' },
    baseStats: Object.fromEntries(BASE_STAT_KEYS.map((k) => [k, ''])) as Record<BaseStatKey, string>,
    tips: { early: blankPair(), mid: blankPair(), late: blankPair() },
    combos: [],
    emblems: [],
    spells: [],
    imageUrl: '',
    gameVersionId,
  };
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? '');
const all = (fd: FormData, key: string) => fd.getAll(key).map((v) => String(v));

/** FormData → raw values. Repeated rows arrive as aligned arrays (one input per column per row). */
export function readHeroForm(fd: FormData): HeroFormValues {
  const specEn = all(fd, 'specialty_en');
  const specAr = all(fd, 'specialty_ar');
  const comboSeq = all(fd, 'combo_sequence');
  const comboEn = all(fd, 'combo_en');
  const comboAr = all(fd, 'combo_ar');
  return {
    id: str(fd, 'id').trim().toLowerCase(),
    nameEn: str(fd, 'name_en'),
    nameAr: str(fd, 'name_ar'),
    titleEn: str(fd, 'title_en'),
    titleAr: str(fd, 'title_ar'),
    overviewEn: str(fd, 'overview_en'),
    overviewAr: str(fd, 'overview_ar'),
    roles: all(fd, 'roles'),
    lanes: all(fd, 'lanes'),
    difficulty: str(fd, 'difficulty'),
    tier: str(fd, 'tier'),
    isMeta: fd.get('is_meta') === 'on',
    isPublished: fd.get('is_published') === 'on',
    specialties: specEn.map((en, i) => ({ en, ar: specAr[i] ?? '' })),
    ratings: Object.fromEntries(RATING_KEYS.map((k) => [k, str(fd, `rating_${k}`)])) as Record<RatingKey, string>,
    baseStats: Object.fromEntries(BASE_STAT_KEYS.map((k) => [k, str(fd, `stat_${k}`)])) as Record<BaseStatKey, string>,
    tips: Object.fromEntries(GAME_PHASES.map((p) => [p, { en: str(fd, `tip_${p}_en`), ar: str(fd, `tip_${p}_ar`) }])) as HeroFormValues['tips'],
    combos: comboSeq.map((seq, i) => ({ sequence: seq.split(/[\s,]+/).filter(Boolean), en: comboEn[i] ?? '', ar: comboAr[i] ?? '' })),
    emblems: all(fd, 'emblems'),
    spells: all(fd, 'spells'),
    imageUrl: str(fd, 'image_url').trim(),
    gameVersionId: str(fd, 'game_version_id'),
  };
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const intIn = (min: number, max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => /^-?\d+$/.test(v), { error: 'invalid_number', abort: true })
    .transform(Number)
    .refine((n) => n >= min && n <= max, { error: 'out_of_range' });

const optionalNumber = (max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d+(\.\d{1,2})?$/.test(v), { error: 'invalid_number', abort: true })
    .transform((v) => (v === '' ? null : Number(v)))
    .refine((n) => n === null || n <= max, { error: 'out_of_range' });

const heroValuesSchema = z.object({
  id: z
    .string()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => SLUG.test(v) && v.length <= 64, { error: 'invalid_slug' }),
  name: checkLocalized(HERO_LIMITS.name),
  title: checkLocalized(HERO_LIMITS.title),
  overview: checkLocalized(HERO_LIMITS.overview),
  roles: z
    .array(z.enum(HERO_ROLES, { error: 'invalid_choice' }))
    .min(1, { error: 'select_roles' })
    .max(2, { error: 'select_roles' })
    .refine((a) => new Set(a).size === a.length, { error: 'select_roles' }),
  lanes: z
    .array(z.enum(LANES, { error: 'invalid_choice' }))
    .min(1, { error: 'select_lanes' })
    .max(3, { error: 'select_lanes' })
    .refine((a) => new Set(a).size === a.length, { error: 'select_lanes' }),
  difficulty: z.enum(DIFFICULTIES, { error: 'required' }),
  tier: z.union([z.literal(''), z.enum(TIERS)], { error: 'invalid_choice' }),
  specialties: z.array(checkLocalized(HERO_LIMITS.specialty)).max(HERO_LIMITS.specialties, { error: 'too_many' }),
  ratings: z.object(Object.fromEntries(RATING_KEYS.map((k) => [k, intIn(0, 100)])) as Record<RatingKey, ReturnType<typeof intIn>>),
  baseStats: z.object(
    Object.fromEntries(BASE_STAT_KEYS.map((k) => [k, optionalNumber(HERO_LIMITS.baseStatMax)])) as Record<BaseStatKey, ReturnType<typeof optionalNumber>>,
  ),
  tips: z.object({ early: checkLocalized(HERO_LIMITS.tip), mid: checkLocalized(HERO_LIMITS.tip), late: checkLocalized(HERO_LIMITS.tip) }),
  combos: z
    .array(
      z.object({
        sequence: z
          .array(z.enum(SKILL_SLOTS, { error: 'invalid_choice' }))
          .min(2, { error: 'combo_too_short' })
          .max(HERO_LIMITS.comboSlots, { error: 'too_many' }),
        description: checkLocalized(HERO_LIMITS.comboDescription),
      }),
    )
    .max(HERO_LIMITS.combos, { error: 'too_many' }),
  emblems: z.array(z.string().regex(SLUG, { error: 'invalid_choice' })),
  spells: z.array(z.string().regex(SLUG, { error: 'invalid_choice' })),
  imageUrl: z
    .string()
    .refine((v) => v === '' || (/^https:\/\/[^\s]+$/.test(v) && URL.canParse(v)), { error: 'invalid_url' })
    .refine((v) => v.length <= 500, { error: 'too_long' }),
  gameVersionId: z
    .string()
    .refine((v) => v !== '', { error: 'required', abort: true })
    .refine((v) => /^[0-9]+(\.[0-9]+){1,3}$/.test(v), { error: 'invalid_choice' }),
});

export type HeroValidation = { ok: true; value: HeroInput } | { ok: false; errors: FieldErrors };

const isBlankPair = (p: { en: string; ar: string }) => !p.en.trim() && !p.ar.trim();

export function validateHeroForm(values: HeroFormValues): HeroValidation {
  // Fully empty repeater rows are ignored rather than reported.
  const specialties = values.specialties.filter((s) => !isBlankPair(s));
  const combos = values.combos.filter((c) => c.sequence.length > 0 || !isBlankPair(c));

  const parsed = heroValuesSchema.safeParse({
    id: values.id,
    name: { en: values.nameEn, ar: values.nameAr },
    title: { en: values.titleEn, ar: values.titleAr },
    overview: { en: values.overviewEn, ar: values.overviewAr },
    roles: values.roles,
    lanes: values.lanes,
    difficulty: values.difficulty,
    tier: values.tier,
    specialties,
    ratings: values.ratings,
    baseStats: values.baseStats,
    tips: values.tips,
    combos: combos.map((c) => ({ sequence: c.sequence, description: { en: c.en, ar: c.ar } })),
    emblems: [...new Set(values.emblems)],
    spells: [...new Set(values.spells)],
    imageUrl: values.imageUrl,
    gameVersionId: values.gameVersionId,
  });

  if (!parsed.success) return { ok: false, errors: fieldErrorsFrom(parsed.error) };
  const v = parsed.data;
  const baseStats: Partial<Record<BaseStatKey, number>> = {};
  for (const key of BASE_STAT_KEYS) {
    const n = v.baseStats[key];
    if (n !== null) baseStats[key] = n;
  }
  return {
    ok: true,
    value: {
      id: v.id,
      name: v.name,
      title: v.title,
      overview: v.overview,
      roles: v.roles,
      lanes: v.lanes,
      difficulty: v.difficulty,
      tier: v.tier === '' ? null : v.tier,
      isMeta: values.isMeta,
      isPublished: values.isPublished,
      specialties: v.specialties,
      ratings: v.ratings,
      baseStats,
      phaseTips: v.tips,
      combos: v.combos,
      recommendedEmblemIds: v.emblems,
      recommendedSpellIds: v.spells,
      imageUrl: v.imageUrl === '' ? null : v.imageUrl,
      gameVersionId: v.gameVersionId,
    },
  };
}

/** Admin-authored heroes are always editorial content. */
export function toHeroWrite(input: HeroInput): HeroWrite {
  return {
    id: input.id,
    name: input.name,
    title: input.title,
    roles: input.roles,
    lanes: input.lanes,
    difficulty: input.difficulty,
    specialties: input.specialties,
    overview: input.overview,
    ratings: input.ratings,
    base_stats: input.baseStats,
    phase_tips: input.phaseTips,
    combos: input.combos,
    recommended_emblem_ids: input.recommendedEmblemIds,
    recommended_spell_ids: input.recommendedSpellIds,
    tier: input.tier,
    is_meta: input.isMeta,
    image_url: input.imageUrl,
    data_source: 'editorial',
    // Everything in the form was written or checked by an editor.
    editorial_status: 'full',
    translation_status: 'reviewed',
    game_version_id: input.gameVersionId,
    is_published: input.isPublished,
  };
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const pair = (v: Partial<Localized> | null | undefined) => ({ en: text(v?.en), ar: text(v?.ar) });

/** Database row → editable values (tolerates partial JSON written by older tools). */
export function heroRowToValues(row: HeroRow): HeroFormValues {
  const tips = row.phase_tips ?? ({} as HeroRow['phase_tips']);
  return {
    id: row.id,
    nameEn: text(row.name?.en),
    nameAr: text(row.name?.ar),
    titleEn: text(row.title?.en),
    titleAr: text(row.title?.ar),
    overviewEn: text(row.overview?.en),
    overviewAr: text(row.overview?.ar),
    roles: [...(row.roles ?? [])],
    lanes: [...(row.lanes ?? [])],
    difficulty: row.difficulty,
    tier: row.tier ?? '',
    isMeta: row.is_meta,
    isPublished: row.is_published,
    specialties: (Array.isArray(row.specialties) ? row.specialties : []).map(pair),
    ratings: Object.fromEntries(RATING_KEYS.map((k) => [k, String(row.ratings?.[k] ?? 50)])) as Record<RatingKey, string>,
    baseStats: Object.fromEntries(
      BASE_STAT_KEYS.map((k) => {
        const n = row.base_stats?.[k];
        return [k, typeof n === 'number' ? String(n) : ''];
      }),
    ) as Record<BaseStatKey, string>,
    tips: { early: pair(tips.early), mid: pair(tips.mid), late: pair(tips.late) },
    combos: (Array.isArray(row.combos) ? row.combos : []).map((c) => ({ sequence: [...(c.sequence ?? [])], ...pair(c.description) })),
    emblems: [...(row.recommended_emblem_ids ?? [])],
    spells: [...(row.recommended_spell_ids ?? [])],
    imageUrl: row.image_url ?? '',
    gameVersionId: row.game_version_id,
  };
}
