import { ar } from './ar';
import { en, type Dictionary } from './en';

export const LOCALES = ['ar', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/** Egypt first: Arabic (RTL) unless the admin switched to English. */
export const DEFAULT_LOCALE: Locale = 'ar';
export const LOCALE_COOKIE = 'admin_locale';

const DICTIONARIES: Record<Locale, Dictionary> = { ar, en };

export function parseLocale(value: string | null | undefined): Locale {
  return value === 'en' || value === 'ar' ? value : DEFAULT_LOCALE;
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

export function dirFor(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export type { Dictionary };
