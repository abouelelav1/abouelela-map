import type { Metadata } from 'next';

import { LegalDocumentPage } from '@/features/legal/LegalDocumentPage';
import { parseLocale } from '@/lib/i18n';

export const metadata: Metadata = { title: 'Privacy policy' };

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return <LegalDocumentPage kind="privacy" locale={parseLocale((await searchParams).lang)} />;
}
