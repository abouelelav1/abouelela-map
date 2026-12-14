import type { Locale } from '@abouelela/shared';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { initI18n, isLocale, isRTLLocale } from '@/i18n';
import { applyLayoutDirection } from '@/lib/direction';
import { useSettingsStore } from '@/stores/settingsStore';

/** Current UI language plus a switcher that also flips the layout direction. */
export function useLocale() {
  const { i18n } = useTranslation();
  const setStoredLocale = useSettingsStore((s) => s.setLocale);
  const [switching, setSwitching] = useState(false);

  const locale: Locale = isLocale(i18n.language) ? i18n.language : 'en';

  const changeLocale = useCallback(
    async (next: Locale) => {
      if (next === locale) return;
      setSwitching(true);
      setStoredLocale(next);
      initI18n(next);
      // AsyncStorage writes are serialized, so the direction guard write inside
      // applyLayoutDirection also guarantees the locale above is persisted before reloading.
      const reloading = await applyLayoutDirection(isRTLLocale(next));
      if (!reloading) setSwitching(false);
    },
    [locale, setStoredLocale],
  );

  return { locale, isRTL: isRTLLocale(locale), changeLocale, switching };
}
