import { ArrowRight, Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { LazyDetails } from '@/components/LazyDetails';
import { Pager } from '@/components/Pager';
import { ConfirmSubmit } from '@/components/ConfirmSubmit';
import { FormSection, Select } from '@/components/form';
import { Banner, EmptyState, ErrorState, PageHeader, Pill, StatusBadge } from '@/components/states';
import { deleteCounterAction } from '@/features/counters/actions';
import { CounterFormCard } from '@/features/counters/components/CounterFormCard';
import { counterRowToValues, emptyCounterValues, filterCounters, parseCounterFilters } from '@/features/counters/domain/counterForm';
import { getCounterOptions, listCounters } from '@/features/counters/repository';
import { requireAdmin } from '@/lib/auth/session';
import { DB_ERRORS, type DbError } from '@/lib/db/errors';
import { getI18n } from '@/lib/i18n/server';
import { paginate, parsePage, withPage } from '@/lib/paging';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.counters.title };
}

type Params = Record<string, string | string[] | undefined>;
const COUNTER_NOTICES = ['created', 'saved', 'deleted'] as const;
type CounterNotice = (typeof COUNTER_NOTICES)[number];

export default async function CountersPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const filters = parseCounterFilters(params);
  const db = await createSupabaseServerClient();

  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const notice = one(params.notice);
  const errCode = one(params.error);

  if (!db) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.counters.title} subtitle={t.counters.subtitle} />
        <ErrorState title={t.counters.loadError} body={t.dbErrors.network} retryHref="/counters" retryLabel={t.common.retry} />
      </div>
    );
  }

  const [countersRes, optionsRes] = await Promise.all([listCounters(db), getCounterOptions(db)]);
  if (!countersRes.ok || !optionsRes.ok) {
    const err = !countersRes.ok ? countersRes.error : !optionsRes.ok ? optionsRes.error : 'unknown';
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.counters.title} subtitle={t.counters.subtitle} />
        <ErrorState title={t.counters.loadError} body={t.dbErrors[err]} retryHref="/counters" retryLabel={t.common.retry} />
      </div>
    );
  }

  const options = optionsRes.data;
  const heroMap = new Map(options.heroes.map((h) => [h.id, h.name[locale]]));
  const defaultVersion = options.gameVersions.find((v) => v.isCurrent)?.id ?? options.gameVersions[0]?.id ?? '';
  const filtered = filterCounters(countersRes.data, filters);
  const paged = paginate(filtered, parsePage(params.page), 20);
  const formText = {
    counters: t.counters,
    forms: t.forms,
    game: { dataSources: t.game.dataSources },
    dbErrors: t.dbErrors,
    heroForm: { current: t.heroForm.current },
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.counters.title} subtitle={t.counters.subtitle} />

      {(DB_ERRORS as readonly string[]).includes(errCode) ? <Banner tone="danger">{t.dbErrors[errCode as DbError]}</Banner> : null}
      {(COUNTER_NOTICES as readonly string[]).includes(notice) ? <Banner tone="success">{t.counters.notices[notice as CounterNotice]}</Banner> : null}

      <FormSection title={t.counters.newTitle}>
        <CounterFormCard mode="create" initialValues={emptyCounterValues(defaultVersion)} options={options} locale={locale} t={formText} idPrefix="new_" />
      </FormSection>

      <form method="get" role="search" className="card-plain flex flex-wrap items-end gap-3 p-4">
        <label className="flex min-w-60 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
          {t.counters.filterHero}
          <Select name="hero" defaultValue={filters.heroId ?? ''}>
            <option value="">{t.counters.allHeroes}</option>
            {options.heroes.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name[locale]} ({h.id})
              </option>
            ))}
          </Select>
        </label>
        <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold">
          {t.counters.apply}
        </button>
        {filters.heroId ? (
          <Link href="/counters" className="inline-flex h-11 items-center rounded-xl border border-line bg-surface/60 px-4 text-xs font-bold text-violet-300 hover:border-primary/60">
            {t.counters.clear}
          </Link>
        ) : null}
      </form>

      {countersRes.data.length === 0 ? (
        <EmptyState title={t.counters.emptyTitle} body={t.counters.emptyBody} />
      ) : filtered.length === 0 ? (
        <EmptyState
          variant="search"
          title={t.counters.noResultsTitle}
          body={t.counters.noResultsBody}
          action={
            <Link href="/counters" className="inline-flex h-10 items-center rounded-xl border border-line bg-surface/60 px-4 text-sm font-bold hover:border-primary/60">
              {t.counters.clear}
            </Link>
          }
        />
      ) : (
        <section aria-label={t.counters.title} className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            <span className="font-display text-base font-bold text-ink">{filtered.length}</span> {t.counters.results}
          </p>
          <ul className="flex flex-col gap-3">
            {paged.rows.map((c) => {
              const targetName = heroMap.get(c.hero_id) ?? c.hero_id;
              const counterName = heroMap.get(c.counter_hero_id) ?? c.counter_hero_id;
              return (
                <li key={c.id} className="card-plain flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                      <span className="text-violet-200">{counterName}</span>
                      <ArrowRight aria-hidden className="size-4 text-gold-hi rtl:rotate-180" />
                      <span className="text-ink">{targetName}</span>
                      <Pill tone="gold">{c.effectiveness}%</Pill>
                      <Pill tone="purple">{t.game.dataSources[c.data_source]}</Pill>
                      <Pill>{c.game_version_id}</Pill>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={c.is_published ? 'published' : 'draft'} label={c.is_published ? t.items.statuses.published : t.items.statuses.draft} />
                      <form action={deleteCounterAction}>
                        <input type="hidden" name="counter_id" value={c.id} />
                        <ConfirmSubmit
                          label={t.counters.delete}
                          question={t.counters.confirmDelete}
                          confirmLabel={t.counters.confirm}
                          cancelLabel={t.forms.cancel}
                          icon={<Trash2 aria-hidden className="size-3.5" />}
                        />
                      </form>
                    </div>
                  </div>

                  <p className="text-sm text-muted">{c.reason[locale]}</p>
                  {c.mistakes_to_avoid ? (
                    <p className="text-xs text-faint">
                      <strong className="text-amber-200">{t.counters.mistakesToAvoid}:</strong> {c.mistakes_to_avoid[locale]}
                    </p>
                  ) : null}

                  <LazyDetails className="rounded-lg border border-line bg-obsidian/40 p-3" summary={t.counters.edit} summaryClassName="cursor-pointer text-xs font-bold text-violet-300 hover:underline">
                    <div className="mt-4">
                      <CounterFormCard
                        mode="edit"
                        counterId={c.id}
                        updatedAt={c.updated_at}
                        initialValues={counterRowToValues(c)}
                        options={options}
                        locale={locale}
                        t={formText}
                        idPrefix={`edit_${c.id}_`}
                      />
                    </div>
                  </LazyDetails>
                </li>
              );
            })}
          </ul>
          <Pager info={paged} isAr={locale === 'ar'} noun={['كاونتر', 'counters']} hrefFor={(p) => withPage('/counters', { hero: filters.heroId }, p)} />
        </section>
      )}
    </div>
  );
}
