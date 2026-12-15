import { SKILL_SLOTS, type SkillSlot } from '@abouelela/shared';
import { z } from 'zod';

import { checkLocalized, fieldErrorsFrom, type FieldErrors, type Localized } from '@/lib/forms';

/** Skill editor domain: one skill per hero slot, id `<hero-id>-<slot>` (same convention as the seed). */

export const SKILL_LIMITS = { name: 60, description: 1500, cooldownMax: 999.9, manaMax: 9999, tag: 24, tags: 8 } as const;

export interface SkillFormValues {
  slot: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  cooldown: string;
  manaCost: string;
  tags: string;
}

export interface SkillInput {
  slot: SkillSlot;
  name: Localized;
  description: Localized;
  cooldownSeconds: number | null;
  manaCost: number | null;
  tags: string[];
}

export interface SkillRow {
  id: string;
  hero_id: string;
  slot: SkillSlot;
  name: Localized;
  description: Localized;
  cooldown_seconds: number | string | null;
  mana_cost: number | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export type SkillWrite = Pick<SkillRow, 'id' | 'hero_id' | 'slot' | 'name' | 'description' | 'mana_cost' | 'tags'> & {
  cooldown_seconds: number | null;
  /** Saving in the admin marks a draft Arabic translation as reviewed (migration 013). */
  translation_status: 'reviewed';
};

export const skillIdFor = (heroId: string, slot: SkillSlot) => `${heroId}-${slot}`;

export function emptySkillValues(slot: SkillSlot): SkillFormValues {
  return { slot, nameEn: '', nameAr: '', descriptionEn: '', descriptionAr: '', cooldown: '', manaCost: '', tags: '' };
}

export function readSkillForm(fd: FormData): SkillFormValues {
  const s = (k: string) => String(fd.get(k) ?? '');
  return {
    slot: s('slot'),
    nameEn: s('name_en'),
    nameAr: s('name_ar'),
    descriptionEn: s('description_en'),
    descriptionAr: s('description_ar'),
    cooldown: s('cooldown'),
    manaCost: s('mana_cost'),
    tags: s('tags'),
  };
}

/** "Damage, slow ،CC" → ["damage", "slow", "cc"]; commas in English or Arabic, spaces become dashes. */
export function parseTags(raw: string): string[] {
  const tags = raw
    .split(/[,،\n]/)
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, '-'))
    .filter(Boolean);
  return [...new Set(tags)];
}

const TAG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const skillValuesSchema = z.object({
  slot: z.enum(SKILL_SLOTS, { error: 'invalid_choice' }),
  name: checkLocalized(SKILL_LIMITS.name),
  description: checkLocalized(SKILL_LIMITS.description),
  cooldown: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{1,3}(\.\d)?$/.test(v), { error: 'invalid_number', abort: true })
    .transform((v) => (v === '' ? null : Number(v)))
    .refine((n) => n === null || n <= SKILL_LIMITS.cooldownMax, { error: 'out_of_range' }),
  manaCost: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d+$/.test(v), { error: 'invalid_number', abort: true })
    .transform((v) => (v === '' ? null : Number(v)))
    .refine((n) => n === null || n <= SKILL_LIMITS.manaMax, { error: 'out_of_range' }),
  tags: z
    .array(z.string())
    .refine((tags) => tags.length <= SKILL_LIMITS.tags, { error: 'too_many', abort: true })
    .refine((tags) => tags.every((t) => TAG.test(t) && t.length <= SKILL_LIMITS.tag), { error: 'invalid_tags' }),
});

export type SkillValidation = { ok: true; value: SkillInput } | { ok: false; errors: FieldErrors };

export function validateSkillForm(values: SkillFormValues): SkillValidation {
  const parsed = skillValuesSchema.safeParse({
    slot: values.slot,
    name: { en: values.nameEn, ar: values.nameAr },
    description: { en: values.descriptionEn, ar: values.descriptionAr },
    cooldown: values.cooldown,
    manaCost: values.manaCost,
    tags: parseTags(values.tags),
  });
  if (!parsed.success) return { ok: false, errors: fieldErrorsFrom(parsed.error) };
  const v = parsed.data;
  return {
    ok: true,
    value: { slot: v.slot, name: v.name, description: v.description, cooldownSeconds: v.cooldown, manaCost: v.manaCost, tags: v.tags },
  };
}

export function toSkillWrite(heroId: string, input: SkillInput, existingId?: string): SkillWrite {
  return {
    id: existingId ?? skillIdFor(heroId, input.slot),
    hero_id: heroId,
    slot: input.slot,
    name: input.name,
    description: input.description,
    cooldown_seconds: input.cooldownSeconds,
    mana_cost: input.manaCost,
    tags: input.tags,
    translation_status: 'reviewed',
  };
}

export function skillRowToValues(row: SkillRow): SkillFormValues {
  const cd = row.cooldown_seconds;
  return {
    slot: row.slot,
    nameEn: row.name?.en ?? '',
    nameAr: row.name?.ar ?? '',
    descriptionEn: row.description?.en ?? '',
    descriptionAr: row.description?.ar ?? '',
    // numeric(5,1) arrives as a string from PostgREST; show "7" rather than "7.0".
    cooldown: cd === null || cd === undefined ? '' : String(Number(cd)),
    manaCost: row.mana_cost === null || row.mana_cost === undefined ? '' : String(row.mana_cost),
    tags: (row.tags ?? []).join(', '),
  };
}
