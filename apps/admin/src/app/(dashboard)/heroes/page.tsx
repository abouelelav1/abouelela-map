import { DIFFICULTIES, HERO_ROLES } from '@abouelela/shared';
import { Plus, Search } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Pager } from '@/components/Pager';
import { Select, TextInput } from '@/components/form';
import { EmptyState, ErrorState, PageHeader, Pill, StatusBadge } from '@/components/states';
import { cx } from '@/components/ui';
import { HeroAvatar } from '@/features/heroes/components/HeroAvatar';
import { filterHeroes, hasActiveFilters, heroStatus, parseHeroFilters, SKILLS_PER_HERO } from '@/features/heroes/domain/heroList';
import { listHeroes } from '@/features/heroes/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { paginate, parsePage, withPage } from '@/lib/paging';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.heroes.title };
}

type Params = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function HeroesPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const filters = parseHeroFilters(params);
  const db = await createSupabaseServerClient();
  const result = db ? await listHeroes(db) : null;
  const other = locale === 'ar' ? 'en' : 'ar';
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium' });
  const statusLabel = { published: t.heroes.statuses.published, draft: t.heroes.statuses.draft, deleted: t.heroes.statuses.deleted };

  const newButton = (
    <Link href="/heroes/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold hover:bg-primary-hover">
      <Plus aria-hidden className="size-4" />
      {t.heroes.new}
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.heroes.title} subtitle={t.heroes.subtitle} actions={newButton} />

      <form method="get" role="search" className="card-plain grid gap-3 p-4 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.heroes.searchLabel}
          <span className="relative">
            <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-faint" />
            <TextInput name="q" type="search" defaultValue={filters.q} placeholder={t.heroes.searchPlaceholder} className="ps-9" maxLength={60} />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.heroes.filterRole}
          <Select name="role" defaultValue={filters.role ?? ''}>
            <option value="">{t.heroes.any}</option>
            {HERO_ROLES.map((r) => (
              <option key={r} value={r}>
                {t.game.roles[r]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.heroes.filterDifficulty}
          <Select name="difficulty" defaultValue={filters.difficulty ?? ''}>
            <option value="">{t.heroes.any}</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {t.game.difficulty[d]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.heroes.filterStatus}
          <Select name="status" defaultValue={filters.status}>
            {(['active', 'published', 'draft', 'deleted', 'all'] as const).map((s) => (
              <option key={s} value={s}>
                {t.heroes.statuses[s]}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold">
            {t.heroes.apply}
          </button>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-muted md:col-span-5">
          <input type="checkbox" name="incomplete" value="1" defaultChecked={filters.incomplete} className="size-4 accent-primary" />
          {t.heroes.incompleteOnly}
          {hasActiveFilters(filters) ? (
            <a href="/heroes" className="ms-auto font-bold text-violet-300 hover:underline">
              {t.heroes.clear}
            </a>
          ) : null}
        </label>
      </form>

      {!result || !result.ok ? (
        <ErrorState title={t.heroes.loadError} body={t.dbErrors[result && !result.ok ? result.error : 'network']} retryHref="/heroes" retryLabel={t.common.retry} />
      ) : result.data.length === 0 ? (
        <EmptyState title={t.heroes.emptyTitle} body={t.heroes.emptyBody} action={newButton} />
      ) : (
        (() => {
          const heroes = filterHeroes(result.data, filters);
          const paged = paginate(heroes, parsePage(params.page), 24);
          if (heroes.length === 0) {
            return (
              <EmptyState
                variant="search"
                title={t.heroes.noResultsTitle}
                body={t.heroes.noResultsBody}
                action={
                  <a href="/heroes" className="inline-flex h-10 items-center rounded-xl border border-line bg-surface/60 px-4 text-sm font-bold hover:border-primary/60">
                    {t.heroes.clear}
                  </a>
                }
              />
            );
          }
          return (
            <section aria-label={t.heroes.title} className="flex flex-col gap-2">
              <p className="text-xs text-muted">
                <span className="font-display text-base font-bold text-ink">{heroes.length}</span> {t.heroes.results}
              </p>
              <ul className="flex flex-col divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-surface-deep/60">
                {paged.rows.map((h) => {
                  const status = heroStatus(h);
                  const complete = h.skillCount >= SKILLS_PER_HERO;
                  return (
                    <li key={h.id}>
                      <Link href={`/heroes/${h.id}`} className={cx('flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition hover:bg-surface/70', status === 'deleted' && 'opacity-60')}>
                        <HeroAvatar name={h.name.en} role={h.roles[0]} />
                        <span className="flex min-w-40 flex-1 flex-col">
                          <span className="flex items-center gap-2 text-sm font-bold">
                            {h.name[locale]}
                            {h.isMeta ? <Pill tone="gold">{t.heroes.meta}</Pill> : null}
                          </span>
                          <span className="text-xs text-faint">
                            <span lang={other}>{h.name[other]}</span> · <span className="ltr-term font-mono">{h.id}</span>
                          </span>
                        </span>
                        <span className="flex flex-wrap gap-1">
                          {h.roles.map((r) => (
                            <Pill key={r} tone="purple">
                              {t.game.roles[r]}
                            </Pill>
                          ))}
                          {h.lanes.map((l) => (
                            <Pill key={l}>{t.game.lanes[l]}</Pill>
                          ))}
                        </span>
                        <span className="w-16 text-xs text-muted">{t.game.difficulty[h.difficulty]}</span>
                        <span className="w-8 text-center font-display text-lg font-bold text-gold-hi" title={t.heroes.columns.tier}>
                          {h.tier ?? '—'}
                        </span>
                        <span className={cx('w-14 text-center font-display text-sm font-bold', complete ? 'text-emerald-300' : 'text-amber-300')} title={t.heroes.columns.skills}>
                          {h.skillCount}/{SKILLS_PER_HERO}
                        </span>
                        <StatusBadge status={status} label={statusLabel[status]} />
                        <span className="hidden w-28 text-end font-display text-xs text-faint xl:inline">{date.format(new Date(h.updatedAt))}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <Pager info={paged} isAr={locale === 'ar'} noun={['بطل', 'heroes']} hrefFor={(p) => withPage('/heroes', { q: first(params.q), role: first(params.role), difficulty: first(params.difficulty), status: first(params.status), incomplete: first(params.incomplete) }, p)} />
            </section>
          );
        })()
      )}
    </div>
  );
}
