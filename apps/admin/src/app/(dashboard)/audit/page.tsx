import type { Metadata } from 'next';

import { Select } from '@/components/form';
import { EmptyState, ErrorState, PageHeader, Pagination } from '@/components/states';
import { AuditList } from '@/features/audit/components/AuditList';
import { AUDIT_ACTIONS, AUDITED_TABLES, parseAuditFilters, type AuditFilters } from '@/features/audit/domain/audit';
import { actorNames, listAudit } from '@/features/audit/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.audit.title };
}

function hrefFor(f: AuditFilters, page: number) {
  const q = new URLSearchParams();
  if (f.table) q.set('table', f.table);
  if (f.action) q.set('action', f.action);
  if (page > 1) q.set('page', String(page));
  const s = q.toString();
  return s ? `/audit?${s}` : '/audit';
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user } = await requireAdmin();
  const { t, locale } = await getI18n();
  const filters = parseAuditFilters(await searchParams);
  const db = await createSupabaseServerClient();
  const result = db ? await listAudit(db, filters) : null;
  const actors = db && result?.ok ? await actorNames(db, result.data.entries.map((e) => e.actorId)) : new Map<string, string>();
  const filtered = Boolean(filters.table || filters.action);
  const nf = new Intl.NumberFormat('en');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.audit.title} subtitle={t.audit.subtitle} />

      <form method="get" className="card-plain flex flex-wrap items-end gap-3 p-4">
        <label className="flex min-w-48 flex-col gap-1 text-xs font-semibold text-muted">
          {t.audit.filterTable}
          <Select name="table" defaultValue={filters.table ?? ''}>
            <option value="">{t.audit.any}</option>
            {AUDITED_TABLES.map((table) => (
              <option key={table} value={table}>
                {t.audit.tables[table]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex min-w-40 flex-col gap-1 text-xs font-semibold text-muted">
          {t.audit.filterAction}
          <Select name="action" defaultValue={filters.action ?? ''}>
            <option value="">{t.audit.any}</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {t.audit.actions[a]}
              </option>
            ))}
          </Select>
        </label>
        <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-gradient-to-br from-primary-hover to-primary px-5 text-sm font-bold">
          {t.heroes.apply}
        </button>
        {filtered ? (
          <a href="/audit" className="inline-flex h-11 items-center rounded-xl px-3 text-sm font-semibold text-muted hover:text-ink">
            {t.heroes.clear}
          </a>
        ) : null}
        {result?.ok ? (
          <p className="ms-auto self-center text-xs text-muted">
            <span className="font-display text-base font-bold text-ink">{nf.format(result.data.total)}</span> {t.audit.entries}
          </p>
        ) : null}
      </form>

      {!result || !result.ok ? (
        <ErrorState title={t.audit.loadError} body={t.dbErrors[result && !result.ok ? result.error : 'network']} retryHref={hrefFor(filters, filters.page)} retryLabel={t.common.retry} />
      ) : result.data.entries.length === 0 ? (
        filtered || filters.page > 1 ? (
          <EmptyState variant="search" title={t.audit.noResults} />
        ) : (
          <EmptyState title={t.audit.emptyTitle} body={t.audit.emptyBody} />
        )
      ) : (
        <>
          <AuditList entries={result.data.entries} actors={actors} currentUserId={user.id} t={t.audit} locale={locale} />
          <Pagination
            page={filters.page}
            pages={result.data.pages}
            hrefFor={(p) => hrefFor(filters, p)}
            labels={{ page: t.audit.page, of: t.audit.of, previous: t.audit.previous, next: t.audit.next }}
          />
        </>
      )}
    </div>
  );
}
