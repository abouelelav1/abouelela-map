import Link from 'next/link';

import { BrandMark, Card, CenteredPage } from '@/components/ui';
import { getI18n } from '@/lib/i18n/server';

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <CenteredPage>
      <BrandMark size={44} />
      <Card>
        <p className="font-display text-5xl font-bold text-gold-hi">404</p>
        <h1 className="mt-2 text-2xl font-extrabold">{t.common.notFoundTitle}</h1>
        <p className="mt-2 text-sm text-muted">{t.common.notFoundBody}</p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-xl border border-line bg-surface/60 px-5 text-sm font-bold hover:border-primary/60">
          {t.common.backHome}
        </Link>
      </Card>
    </CenteredPage>
  );
}
