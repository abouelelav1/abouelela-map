import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { ErrorState, PageHeader } from '@/components/states';
import { HeroForm } from '@/features/heroes/components/HeroForm';
import { emptyHeroValues } from '@/features/heroes/domain/heroForm';
import { loadHeroFormOptions } from '@/features/heroes/loaders';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.heroes.new };
}

export default async function NewHeroPage() {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const options = await loadHeroFormOptions();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={
          <Link href="/heroes" className="inline-flex items-center gap-1.5 hover:text-ink">
            <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
            {t.heroes.backToList}
          </Link>
        }
        title={t.heroes.new}
        subtitle={t.heroes.emptyBody}
      />
      {options.ok ? (
        <HeroForm
          mode="create"
          initialValues={emptyHeroValues(options.data.gameVersions.find((v) => v.isCurrent)?.id ?? options.data.gameVersions[0]?.id ?? '')}
          updatedAt={null}
          options={options.data}
          locale={locale}
          t={{ heroForm: t.heroForm, forms: t.forms, game: t.game, dbErrors: t.dbErrors }}
        />
      ) : (
        <ErrorState title={t.common.errorTitle} body={t.dbErrors[options.error]} retryHref="/heroes/new" retryLabel={t.common.retry} />
      )}
    </div>
  );
}
