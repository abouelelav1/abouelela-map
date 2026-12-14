import { localize, type LocalizedText } from '@abouelela/shared';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { isLocale } from '@/i18n';

/** Returns a function that picks the current UI language from a bilingual `{ en, ar }` value. */
export function useLocalized() {
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : 'en';
  return useCallback((text: LocalizedText | null | undefined) => localize(text, locale), [locale]);
}
