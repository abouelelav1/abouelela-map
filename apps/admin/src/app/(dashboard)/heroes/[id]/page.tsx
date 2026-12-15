import type { Metadata } from 'next';

import { ErrorState } from '@/components/states';
import { FlashNotice } from '@/features/heroes/components/FlashNotice';
import { HeroForm } from '@/features/heroes/components/HeroForm';
import { heroRowToValues } from '@/features/heroes/domain/heroForm';
import { loadHero, loadHeroFormOptions } from '@/features/heroes/loaders';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { locale } = await getI18n();
  const hero = await loadHero(id);
  return { title: hero.ok ? hero.data.name[locale] : id };
}

export default async function HeroDetailsPage({ params, searchParams }: Props) {
  await requireAdmin();
  const { id } = await params;
  const { t, locale } = await getI18n();
  const [hero, options] = await Promise.all([loadHero(id), loadHeroFormOptions()]);
  // The layout already handles a missing hero; only option failures surface here.
  if (!hero.ok) return null;
  if (!options.ok) return <ErrorState title={t.common.errorTitle} body={t.dbErrors[options.error]} retryHref={`/heroes/${id}`} retryLabel={t.common.retry} />;

  return (
    <div className="flex flex-col gap-4">
      <FlashNotice params={await searchParams} t={t} />
      <HeroForm
        // Remount when the stored row changes (publish, restore, another tab's save).
        key={hero.data.updated_at}
        mode="edit"
        initialValues={heroRowToValues(hero.data)}
        updatedAt={hero.data.updated_at}
        options={options.data}
        locale={locale}
        readOnly={Boolean(hero.data.deleted_at)}
        t={{ heroForm: t.heroForm, forms: t.forms, game: t.game, dbErrors: t.dbErrors }}
      />
    </div>
  );
}
