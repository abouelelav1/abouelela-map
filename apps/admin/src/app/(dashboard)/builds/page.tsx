import { Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { LazyDetails } from '@/components/LazyDetails';
import { Pager } from '@/components/Pager';
import { ConfirmSubmit, SubmitButton } from '@/components/ConfirmSubmit';
import { FormSection, Select } from '@/components/form';
import { Banner, EmptyState, ErrorState, PageHeader, Pill, StatusBadge } from '@/components/states';
import { deleteBuildAction, toggleBuildPublicAction } from '@/features/builds/actions';
import { BuildFormCard } from '@/features/builds/components/BuildFormCard';
import { buildRowToValues, emptyBuildValues, filterBuilds, orderedItemIds, parseBuildFilters } from '@/features/builds/domain/buildForm';
import { getBuildOptions, listBuilds } from '@/features/builds/repository';
import { requireAdmin } from '@/lib/auth/session';
import { DB_ERRORS, type DbError } from '@/lib/db/errors';
import { getI18n } from '@/lib/i18n/server';
import { paginate, parsePage, withPage } from '@/lib/paging';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.builds.title };
}

type Params = Record<string, string | string[] | undefined>;
const BUILD_NOTICES = ['created', 'saved', 'published', 'unpublished', 'deleted'] as const;
type BuildNotice = (typeof BUILD_NOTICES)[number];

export default async function BuildsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const filters = parseBuildFilters(params);
  const db = await createSupabaseServerClient();

  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const notice = one(params.notice);
  const errCode = one(params.error);

  if (!db) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.builds.title} subtitle={t.builds.subtitle} />
        <ErrorState title={t.builds.loadError} body={t.dbErrors.network} retryHref="/builds" retryLabel={t.common.retry} />
      </div>
    );
  }

  const [buildsRes, optionsRes] = await Promise.all([listBuilds(db), getBuildOptions(db)]);
  if (!buildsRes.ok || !optionsRes.ok) {
    const err = !buildsRes.ok ? buildsRes.error : !optionsRes.ok ? optionsRes.error : 'unknown';
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.builds.title} subtitle={t.builds.subtitle} />
        <ErrorState title={t.builds.loadError} body={t.dbErrors[err]} retryHref="/builds" retryLabel={t.common.retry} />
      </div>
    );
  }

  const options = optionsRes.data;
  const heroMap = new Map(options.heroes.map((h) => [h.id, h.name[locale]]));
  const itemMap = new Map(options.items.map((it) => [it.id, it.name[locale]]));
  const emblemMap = new Map(options.emblems.map((e) => [e.id, e.name[locale]]));
  const spellMap = new Map(options.spells.map((s) => [s.id, s.name[locale]]));
  const defaultVersion = options.gameVersions.find((v) => v.isCurrent)?.id ?? options.gameVersions[0]?.id ?? '';
  const filtered = filterBuilds(buildsRes.data, filters);
  const paged = paginate(filtered, parsePage(params.page), 12);
  const formText = {
    builds: t.builds,
    forms: t.forms,
    game: { lanes: t.game.lanes },
    dbErrors: t.dbErrors,
    heroForm: { current: t.heroForm.current },
  };
  const hasFilters = Boolean(filters.heroId || filters.source !== 'all');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.builds.title} subtitle={t.builds.subtitle} />

      {(DB_ERRORS as readonly string[]).includes(errCode) ? <Banner tone="danger">{t.dbErrors[errCode as DbError]}</Banner> : null}
      {(BUILD_NOTICES as readonly string[]).includes(notice) ? <Banner tone="success">{t.builds.notices[notice as BuildNotice]}</Banner> : null}

      <FormSection title={t.builds.newTitle}>
        <BuildFormCard mode="create" initialValues={emptyBuildValues(defaultVersion)} options={options} locale={locale} t={formText} idPrefix="new_" />
      </FormSection>

      <form method="get" role="search" className="card-plain grid gap-3 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.builds.filterHero}
          <Select name="hero" defaultValue={filters.heroId ?? ''}>
            <option value="">{t.builds.allHeroes}</option>
            {options.heroes.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name[locale]} ({h.id})
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.builds.filterSource}
          <Select name="source" defaultValue={filters.source}>
            <option value="all">{t.builds.allSources}</option>
            <option value="editorial">{t.game.dataSources.editorial}</option>
            <option value="community">{t.game.dataSources.community}</option>
          </Select>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold">
            {t.builds.apply}
          </button>
          {hasFilters ? (
            <Link href="/builds" className="inline-flex h-11 items-center rounded-xl border border-line bg-surface/60 px-3 text-xs font-bold text-violet-300 hover:border-primary/60">
              {t.builds.clear}
            </Link>
          ) : null}
        </div>
      </form>

      {buildsRes.data.length === 0 ? (
        <EmptyState title={t.builds.emptyTitle} body={t.builds.emptyBody} />
      ) : filtered.length === 0 ? (
        <EmptyState
          variant="search"
          title={t.builds.noResultsTitle}
          body={t.builds.noResultsBody}
          action={
            <Link href="/builds" className="inline-flex h-10 items-center rounded-xl border border-line bg-surface/60 px-4 text-sm font-bold hover:border-primary/60">
              {t.builds.clear}
            </Link>
          }
        />
      ) : (
        <section aria-label={t.builds.title} className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            <span className="font-display text-base font-bold text-ink">{filtered.length}</span> {t.builds.results}
          </p>
          <ul className="flex flex-col gap-3">
            {paged.rows.map((b) => {
              const titleText = b.title?.[locale] || b.title?.en || b.title?.ar || b.id;
              const notesText = b.notes?.[locale] || b.notes?.en || b.notes?.ar || '';
              const slotItems = orderedItemIds(b.build_items ?? []);
              return (
                <li key={b.id} className="card-plain flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-ink">{titleText}</span>
                      <Pill tone="purple">{heroMap.get(b.hero_id) ?? b.hero_id}</Pill>
                      {b.lane ? <Pill>{t.game.lanes[b.lane]}</Pill> : null}
                      <Pill tone={b.data_source === 'editorial' ? 'gold' : 'neutral'}>
                        {b.data_source === 'editorial' ? t.builds.editorialBadge : t.builds.communityReadOnly}
                      </Pill>
                      <Pill>{b.game_version_id}</Pill>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={b.is_public ? 'published' : 'draft'} label={b.is_public ? t.builds.published : t.builds.draft} />
                      <form action={toggleBuildPublicAction}>
                        <input type="hidden" name="build_id" value={b.id} />
                        <input type="hidden" name="publish" value={b.is_public ? '0' : '1'} />
                        <SubmitButton pendingLabel={t.forms.saving} variant="ghost" className="h-9 px-3 text-xs">
                          {b.is_public ? t.builds.unpublish : t.builds.publish}
                        </SubmitButton>
                      </form>
                      <form action={deleteBuildAction}>
                        <input type="hidden" name="build_id" value={b.id} />
                        <ConfirmSubmit
                          label={t.builds.delete}
                          question={t.builds.confirmDelete}
                          confirmLabel={t.builds.confirm}
                          cancelLabel={t.forms.cancel}
                          icon={<Trash2 aria-hidden className="size-3.5" />}
                        />
                      </form>
                    </div>
                  </div>

                  {notesText ? <p className="text-sm text-muted">{notesText}</p> : null}

                  <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
                    {b.emblem_id ? <span>{t.builds.emblem}: <strong className="text-ink">{emblemMap.get(b.emblem_id) ?? b.emblem_id}</strong></span> : null}
                    {b.battle_spell_id ? <span>· {t.builds.battleSpell}: <strong className="text-ink">{spellMap.get(b.battle_spell_id) ?? b.battle_spell_id}</strong></span> : null}
                  </div>

                  <ol className="flex flex-wrap gap-1.5">
                    {slotItems.map((itemId, idx) => (
                      <li key={idx} className="rounded-lg border border-line bg-obsidian/60 px-2.5 py-1 text-xs font-semibold text-ink">
                        <span className="me-1 text-faint">{idx + 1}.</span>
                        {itemId ? (itemMap.get(itemId) ?? itemId) : '—'}
                      </li>
                    ))}
                  </ol>

                  {b.data_source === 'editorial' ? (
                    <LazyDetails className="rounded-lg border border-line bg-obsidian/40 p-3" summary={t.builds.edit} summaryClassName="cursor-pointer text-xs font-bold text-violet-300 hover:underline">
                      <div className="mt-4">
                        <BuildFormCard
                          mode="edit"
                          buildId={b.id}
                          updatedAt={b.updated_at}
                          initialValues={buildRowToValues(b)}
                          options={options}
                          locale={locale}
                          t={formText}
                          idPrefix={`edit_${b.id}_`}
                        />
                      </div>
                    </LazyDetails>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Pager info={paged} isAr={locale === 'ar'} noun={['بيلد', 'builds']} hrefFor={(p) => withPage('/builds', { hero: filters.heroId, source: filters.source === 'all' ? null : filters.source }, p)} />
        </section>
      )}
    </div>
  );
}
