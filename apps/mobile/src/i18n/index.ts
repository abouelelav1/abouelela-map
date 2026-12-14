import { DEFAULT_LOCALE, LOCALES, RTL_LOCALES, type Locale } from '@abouelela/shared';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './locales/ar';
import en from './locales/en';

export const resources = {
  en: { translation: en },
  ar: { translation: ar },
} as const;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function isRTLLocale(locale: Locale): boolean {
  return RTL_LOCALES.includes(locale);
}

/** Best supported locale from the device settings (Arabic-first market). */
export function detectDeviceLocale(): Locale {
  for (const deviceLocale of getLocales()) {
    const code = deviceLocale.languageCode;
    if (isLocale(code)) return code;
  }
  return DEFAULT_LOCALE;
}

/** Prefix Arabic UI strings with a right-to-left mark so lines that start with an English game term stay RTL. */
const rtlMarkPostProcessor = {
  type: 'postProcessor' as const,
  name: 'rtlMark',
  process: (value: string, _key: string | string[], _options: unknown, translator: { language?: string }) =>
    translator.language === 'ar' && value.length > 0 && !value.startsWith('\u200F') ? `\u200F${value}` : value,
};

let initialized = false;

export function initI18n(locale: Locale): typeof i18n {
  if (!initialized) {
    initialized = true;
    void i18n.use(initReactI18next).use(rtlMarkPostProcessor).init({
      resources,
      lng: locale,
      fallbackLng: 'en',
      supportedLngs: [...LOCALES],
      interpolation: { escapeValue: false },
      returnNull: false,
      initAsync: false,
      postProcess: ['rtlMark'],
    });
  } else if (i18n.language !== locale) {
    void i18n.changeLanguage(locale);
  }
  return i18n;
}

export { i18n };
