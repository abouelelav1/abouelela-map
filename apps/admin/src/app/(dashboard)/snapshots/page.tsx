import { Download } from 'lucide-react';
import type { Metadata } from 'next';

import { FormSection } from '@/components/form';
import { EmptyState, ErrorState, PageHeader, Pill, StatusBadge } from '@/components/states';
import { SnapshotImportForm } from '@/features/snapshots/components/SnapshotImportForm';
import { listDataVersions } from '@/features/snapshots/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.snapshots.title };
}

export default async function SnapshotsPage() {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const db = await createSupabaseServerClient();
  const versionsRes = db ? await listDataVersions(db) : null;
  const dateFmt = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.snapshots.title} subtitle={t.snapshots.subtitle} />

      <FormSection title={t.snapshots.exportTitle} description={t.snapshots.exportBody}>
        <div>
          <a
            href="/api/snapshots/export"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-primary-hover to-primary px-5 text-sm font-bold shadow-[0_8px_24px_-10px_rgb(124_58_237/0.9)] transition hover:brightness-110"
          >
            <Download aria-hidden className="size-4" />
            {t.snapshots.exportButton}
          </a>
        </div>
      </FormSection>

      <FormSection title={t.snapshots.importTitle} description={t.snapshots.importBody}>
        <SnapshotImportForm t={{ snapshots: t.snapshots, forms: t.forms, dbErrors: t.dbErrors }} />
      </FormSection>

      <section aria-label={t.snapshots.historyTitle} className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <span aria-hidden className="h-5 w-1 rounded-full bg-gradient-to-b from-gold-hi to-gold" />
          {t.snapshots.historyTitle}
        </h2>

        {!versionsRes || !versionsRes.ok ? (
          <ErrorState
            title={t.snapshots.loadError}
            body={t.dbErrors[versionsRes && !versionsRes.ok ? versionsRes.error : 'network']}
            retryHref="/snapshots"
            retryLabel={t.common.retry}
          />
        ) : versionsRes.data.length === 0 ? (
          <EmptyState title={t.snapshots.emptyTitle} body={t.snapshots.emptyBody} />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface-deep/60">
            <table className="w-full min-w-[680px] text-start text-sm">
              <thead className="border-b border-line bg-surface/50 text-xs font-bold text-muted">
                <tr>
                  <th className="px-4 py-3 text-start">{t.snapshots.columns.version}</th>
                  <th className="px-4 py-3 text-start">{t.snapshots.columns.gameVersion}</th>
                  <th className="px-4 py-3 text-start">{t.snapshots.columns.schema}</th>
                  <th className="px-4 py-3 text-start">{t.snapshots.columns.checksum}</th>
                  <th className="px-4 py-3 text-start">{t.snapshots.columns.status}</th>
                  <th className="px-4 py-3 text-start">{t.snapshots.columns.publishedAt}</th>
                  <th className="px-4 py-3 text-start">{t.snapshots.columns.changelog}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {versionsRes.data.map((row) => {
                  const note = row.changelog?.[locale] || row.changelog?.en || row.changelog?.ar || '—';
                  return (
                    <tr key={row.id} className="hover:bg-surface/40">
                      <td className="px-4 py-3 font-display text-base font-bold text-gold-hi">v{row.version}</td>
                      <td className="px-4 py-3">
                        <Pill tone="purple">{row.game_version_id}</Pill>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">s{row.schema_version}</td>
                      <td className="px-4 py-3">
                        <code className="ltr-term font-mono text-xs text-muted" title={row.checksum}>
                          {row.checksum.slice(0, 16)}…
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.is_published ? 'published' : 'draft'} label={row.is_published ? t.snapshots.published : t.snapshots.draft} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{row.published_at ? dateFmt.format(new Date(row.published_at)) : '—'}</td>
                      <td className="max-w-xs truncate px-4 py-3 text-xs text-muted" title={note}>
                        {note}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
