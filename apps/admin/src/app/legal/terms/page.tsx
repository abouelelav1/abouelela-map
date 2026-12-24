import type { Metadata } from 'next';

import { LegalDocumentPage } from '@/features/legal/LegalDocumentPage';
import { parseLocale } from '@/lib/i18n';

export const metadata: Metadata = { title: 'Terms of use' };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return <LegalDocumentPage kind="terms" locale={parseLocale((await searchParams).lang)} />;
}
