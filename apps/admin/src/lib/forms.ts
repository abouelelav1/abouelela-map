import { z } from 'zod';

/** Stable validation codes; each has an AR/EN message in the dictionaries (`forms.errors`). */
export const FIELD_ERRORS = [
  'required',
  'too_long',
  'too_many',
  'invalid_slug',
  'invalid_number',
  'out_of_range',
  'invalid_choice',
  'invalid_url',
  'select_roles',
  'select_lanes',
  'combo_too_short',
  'invalid_tags',
  'same_hero',
  'duplicate_items',
  'select_items',
  'invalid_json',
] as const;
export type FieldError = (typeof FIELD_ERRORS)[number];

/** Field path (e.g. `name.ar`, `specialties.1.en`, `ratings.offense`) → first error code. */
export type FieldErrors = Record<string, FieldError>;

export interface Localized {
  en: string;
  ar: string;
}

/** Both languages required and trimmed, each at most `max` characters. */
export function checkLocalized(max: number) {
  const one = z
    .string()
    .trim()
    .refine((v) => v.length > 0, { error: 'required', abort: true })
    .refine((v) => v.length <= max, { error: 'too_long' });
  return z.object({ en: one, ar: one });
}

const asCode = (message: string): FieldError => ((FIELD_ERRORS as readonly string[]).includes(message) ? (message as FieldError) : 'invalid_choice');

export function fieldErrorsFrom(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || '_form';
    out[key] ??= asCode(issue.message);
  }
  return out;
}

/** True when any error sits on `prefix` itself or below it (`combos` → `combos.0.description.ar`). */
export function hasErrorUnder(errors: FieldErrors | undefined, prefix: string): boolean {
  if (!errors) return false;
  return Object.keys(errors).some((k) => k === prefix || k.startsWith(`${prefix}.`));
}
