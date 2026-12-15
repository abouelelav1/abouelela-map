import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { ErrorState, PageHeader } from '@/components/states';
import { ItemForm } from '@/features/items/components/ItemForm';
import { emptyItemValues } from '@/features/items/domain/itemForm';
import { listItemGameVersions } from '@/features/items/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.items.new };
}

export default async function NewItemPage() {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const db = await createSupabaseServerClient();
  const versions = db ? await listItemGameVersions(db) : null;

  const eyebrow = (
    <Link href="/items" className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-300 hover:underline">
      <ArrowLeft aria-hidden className="size-3.5 rtl:rotate-180" />
      {t.items.backToList}
    </Link>
  );

  if (!versions || !versions.ok) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={eyebrow} title={t.items.new} />
        <ErrorState
          title={t.items.loadError}
          body={t.dbErrors[versions && !versions.ok ? versions.error : 'network']}
          retryHref="/items/new"
          retryLabel={t.common.retry}
        />
      </div>
    );
  }

  const defaultVersion = versions.data.find((v) => v.isCurrent)?.id ?? versions.data[0]?.id ?? '';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={eyebrow} title={t.items.new} subtitle={t.items.subtitle} />
      <ItemForm
        mode="create"
        initialValues={emptyItemValues(defaultVersion)}
        updatedAt={null}
        gameVersions={versions.data}
        locale={locale}
        t={{ items: t.items, forms: t.forms, game: t.game, dbErrors: t.dbErrors, heroForm: { current: t.heroForm.current, noVersions: t.heroForm.noVersions } }}
      />
    </div>
  );
}
