import 'server-only';

import { cookies } from 'next/headers';

import { LOCALE_COOKIE, dirFor, getDictionary, parseLocale, type Locale } from './index';

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return parseLocale(store.get(LOCALE_COOKIE)?.value);
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, dir: dirFor(locale), t: getDictionary(locale) };
}
