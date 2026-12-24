import * as Linking from 'expo-linking';

import type { Locale } from '@abouelela/shared';

/** Public pages served by the admin site (`apps/admin/src/app/legal`). */
const SITE = 'https://abouelela-map.vercel.app/legal';

export type LegalPage = 'privacy' | 'terms' | 'delete-account';

export function openLegalPage(page: LegalPage, locale: Locale): void {
  void Linking.openURL(`${SITE}/${page}?lang=${locale}`).catch(() => undefined);
}
