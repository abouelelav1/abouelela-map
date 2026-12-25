import { ITEM_CATEGORIES } from '@abouelela/shared';
import { Plus, Search } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { Pager } from '@/components/Pager';
import { Select, TextInput } from '@/components/form';
import { Banner, EmptyState, ErrorState, PageHeader, Pill, StatusBadge } from '@/components/states';
import { toggleItemPublishAction } from '@/features/items/actions';
import { filterItems, hasActiveItemFilters, ITEM_TIERS, parseItemFilters } from '@/features/items/domain/itemForm';
import { listItems } from '@/features/items/repository';
import { requireAdmin } from '@/lib/auth/session';
import { DB_ERRORS, type DbError } from '@/lib/db/errors';
import { getI18n } from '@/lib/i18n/server';
import { paginate, parsePage, withPage } from '@/lib/paging';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.items.title };
}

type Params = Record<string, string | string[] | undefined>;
const ITEM_NOTICES = ['created', 'saved', 'published', 'unpublished', 'deleted'] as const;
type ItemNotice = (typeof ITEM_NOTICES)[number];

export default async function ItemsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const filters = parseItemFilters(params);
  const db = await createSupabaseServerClient();
  const result = db ? await listItems(db) : null;
  const other = locale === 'ar' ? 'en' : 'ar';

  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const notice = one(params.notice);
  const errCode = one(params.error);

  const newButton = (
    <Link
      href="/items/new"
      className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold hover:bg-primary-hover"
    >
      <Plus aria-hidden className="size-4" />
      {t.items.new}
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.items.title} subtitle={t.items.subtitle} actions={newButton} />

      {(DB_ERRORS as readonly string[]).includes(errCode) ? <Banner tone="danger">{t.dbErrors[errCode as DbError]}</Banner> : null}
      {(ITEM_NOTICES as readonly string[]).includes(notice) ? <Banner tone="success">{t.items.notices[notice as ItemNotice]}</Banner> : null}

      <form method="get" role="search" className="card-plain grid gap-3 p-4 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.items.searchLabel}
          <span className="relative">
            <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-faint" />
            <TextInput name="q" type="search" defaultValue={filters.q} placeholder={t.items.searchPlaceholder} className="ps-9" maxLength={60} />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.items.filterCategory}
          <Select name="category" defaultValue={filters.category ?? ''}>
            <option value="">{t.items.any}</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.game.itemCategories[c]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.items.filterTier}
          <Select name="tier" defaultValue={filters.tier ? String(filters.tier) : ''}>
            <option value="">{t.items.any}</option>
            {ITEM_TIERS.map((tier) => {
              const key = String(tier) as '1' | '2' | '3';
              return (
                <option key={tier} value={key}>
                  {t.game.itemTiers[key]}
                </option>
              );
            })}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {t.items.filterStatus}
          <Select name="status" defaultValue={filters.status}>
            {(['all', 'published', 'draft'] as const).map((s) => (
              <option key={s} value={s}>
                {t.items.statuses[s]}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold">
            {t.items.apply}
          </button>
          {hasActiveItemFilters(filters) ? (
            <Link href="/items" className="inline-flex h-11 items-center rounded-xl border border-line bg-surface/60 px-3 text-xs font-bold text-violet-300 hover:border-primary/60">
              {t.items.clear}
            </Link>
          ) : null}
        </div>
      </form>

      {!result || !result.ok ? (
        <ErrorState title={t.items.loadError} body={t.dbErrors[result && !result.ok ? result.error : 'network']} retryHref="/items" retryLabel={t.common.retry} />
      ) : result.data.length === 0 ? (
        <EmptyState title={t.items.emptyTitle} body={t.items.emptyBody} action={newButton} />
      ) : (
        (() => {
          const items = filterItems(result.data, filters);
          const paged = paginate(items, parsePage(params.page), 24);
          if (items.length === 0) {
            return (
              <EmptyState
                variant="search"
                title={t.items.noResultsTitle}
                body={t.items.noResultsBody}
                action={
                  <Link href="/items" className="inline-flex h-10 items-center rounded-xl border border-line bg-surface/60 px-4 text-sm font-bold hover:border-primary/60">
                    {t.items.clear}
                  </Link>
                }
              />
            );
          }

          return (
            <section aria-label={t.items.title} className="flex flex-col gap-2">
              <p className="text-xs text-muted">
                <span className="font-display text-base font-bold text-ink">{items.length}</span> {t.items.results}
              </p>
              <ul className="flex flex-col divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-surface-deep/60">
                {paged.rows.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition hover:bg-surface/50">
                    <Link href={`/items/${item.id}`} className="flex min-w-44 flex-1 flex-col">
                      <span className="text-sm font-bold text-ink hover:text-violet-300">{item.name[locale]}</span>
                      <span className="text-xs text-faint">
                        <span lang={other}>{item.name[other]}</span> · <span className="ltr-term font-mono">{item.id}</span>
                      </span>
                    </Link>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Pill tone="purple">{t.game.itemCategories[item.category]}</Pill>
                      <Pill tone="gold">
                        {t.items.tierShort}
                        {item.tier}
                      </Pill>
                      <span className="ltr-term font-display text-sm font-bold text-gold-hi">
                        {item.price} {t.items.gold}
                      </span>
                    </div>

                    <div className="hidden flex-wrap gap-1 lg:flex">
                      {item.stats.slice(0, 3).map((s, idx) => (
                        <Pill key={`${s.stat}-${idx}`}>
                          +{s.value}
                          {s.unit === 'percent' ? '%' : ''} {s.stat}
                        </Pill>
                      ))}
                    </div>

                    <StatusBadge status={item.isPublished ? 'published' : 'draft'} label={item.isPublished ? t.items.statuses.published : t.items.statuses.draft} />

                    <form action={toggleItemPublishAction}>
                      <input type="hidden" name="item_id" value={item.id} />
                      <input type="hidden" name="publish" value={item.isPublished ? '0' : '1'} />
                      <input type="hidden" name="return_to" value="/items" />
                      <button
                        type="submit"
                        className="inline-flex h-8 items-center rounded-lg border border-line bg-surface/60 px-2.5 text-xs font-bold text-muted hover:border-primary/60 hover:text-ink"
                      >
                        {item.isPublished ? t.items.unpublish : t.items.publish}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
              <Pager info={paged} isAr={locale === 'ar'} noun={['أيتم', 'items']} hrefFor={(p) => withPage('/items', { q: one(params.q), category: one(params.category), tier: one(params.tier), status: one(params.status) }, p)} />
            </section>
          );
        })()
      )}
    </div>
  );
}
