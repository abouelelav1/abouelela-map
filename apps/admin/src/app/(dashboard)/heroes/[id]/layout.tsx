import { ArchiveRestore, ArrowLeft, Eye, EyeOff, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ConfirmSubmit, SubmitButton } from '@/components/ConfirmSubmit';
import { Banner, ErrorState, Pill, StatusBadge } from '@/components/states';
import { heroStatusAction } from '@/features/heroes/actions';
import { HeroAvatar } from '@/features/heroes/components/HeroAvatar';
import { HeroTabs } from '@/features/heroes/components/HeroTabs';
import { heroStatus, SKILLS_PER_HERO } from '@/features/heroes/domain/heroList';
import { loadHero } from '@/features/heroes/loaders';
import { listSkills } from '@/features/heroes/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Hero workspace frame: identity, status, publish / trash / restore, and the tabs. */
export default async function HeroLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { t, locale } = await getI18n();
  const hero = await loadHero(id);

  if (!hero.ok) {
    if (hero.error === 'not_found') notFound();
    return <ErrorState title={t.heroes.loadError} body={t.dbErrors[hero.error]} retryHref={`/heroes/${id}`} retryLabel={t.common.retry} />;
  }

  const h = hero.data;
  const db = await createSupabaseServerClient();
  const skills = db ? await listSkills(db, h.id) : null;
  const skillCount = skills?.ok ? skills.data.length : null;
  const status = heroStatus({ isPublished: h.is_published, deletedAt: h.deleted_at });
  const other = locale === 'ar' ? 'en' : 'ar';
  const statusLabel = { published: t.heroes.statuses.published, draft: t.heroes.statuses.draft, deleted: t.heroes.statuses.deleted }[status];

  const opForm = (op: string, children: React.ReactNode) => (
    <form action={heroStatusAction}>
      <input type="hidden" name="hero_id" value={h.id} />
      <input type="hidden" name="op" value={op} />
      {children}
    </form>
  );

  return (
    <div className="flex flex-col gap-5">
      <Link href="/heroes" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
        {t.heroes.backToList}
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <HeroAvatar name={h.name.en} role={h.roles[0]} size="lg" />
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-3xl font-extrabold">
              {h.name[locale]}
              <span lang={other} className="text-lg font-semibold text-muted">
                {h.name[other]}
              </span>
            </h1>
            <p className="text-sm text-muted">{h.title[locale]}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={status} label={statusLabel} />
              <Pill>
                <span className="font-mono">{h.id}</span>
              </Pill>
              <Pill tone="gold">
                {t.heroes.patch} {h.game_version_id}
              </Pill>
              {h.is_meta ? <Pill tone="gold">{t.heroes.meta}</Pill> : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status === 'deleted' ? (
            opForm(
              'restore',
              <SubmitButton variant="gold" pendingLabel={t.forms.saving}>
                <ArchiveRestore aria-hidden className="size-4" />
                {t.heroes.restore}
              </SubmitButton>,
            )
          ) : (
            <>
              {opForm(
                status === 'published' ? 'unpublish' : 'publish',
                <SubmitButton variant={status === 'published' ? 'ghost' : 'gold'} pendingLabel={t.forms.saving}>
                  {status === 'published' ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
                  {status === 'published' ? t.heroes.unpublish : t.heroes.publish}
                </SubmitButton>,
              )}
              {opForm(
                'trash',
                <ConfirmSubmit label={t.heroes.moveToTrash} question={t.heroes.confirmTrash} confirmLabel={t.heroes.confirm} cancelLabel={t.forms.cancel} icon={<Trash2 aria-hidden className="size-4" />} />,
              )}
            </>
          )}
        </div>
      </header>

      {status === 'deleted' ? <Banner tone="danger">{t.heroes.trashBanner}</Banner> : status === 'draft' ? <Banner tone="warning">{t.heroes.draftBanner}</Banner> : null}

      <HeroTabs heroId={h.id} labels={t.heroes.tabs} skillsBadge={skillCount === null ? '' : `${skillCount}/${SKILLS_PER_HERO}`} />

      <div>{children}</div>
    </div>
  );
}
