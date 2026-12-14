import type { Locale } from './constants';

/** A string stored in both supported languages. */
export interface LocalizedText {
  en: string;
  ar: string;
}

/** Pick the right language, falling back to English then Arabic. */
export function localize(text: LocalizedText | null | undefined, locale: Locale): string {
  if (!text) return '';
  return text[locale] || text.en || text.ar;
}
