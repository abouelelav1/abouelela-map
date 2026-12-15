import { ChevronDown } from 'lucide-react';
import Link from 'next/link';

import { cx } from '@/components/ui';
import type { Dictionary, Locale } from '@/lib/i18n';

import { auditEvent, diffEntry, formatValue, recordLabel, type AuditEntry, type AuditEvent } from '../domain/audit';

const EVENT_TONE: Record<AuditEvent, string> = {
  insert: 'border-success/50 bg-success/10 text-emerald-200',
  update: 'border-primary/50 bg-primary/15 text-violet-200',
  delete: 'border-danger/50 bg-danger/10 text-red-200',
  publish: 'border-success/50 bg-success/10 text-emerald-200',
  unpublish: 'border-gold/50 bg-gold/10 text-amber-200',
  soft_delete: 'border-danger/50 bg-danger/10 text-red-200',
  restore: 'border-success/50 bg-success/10 text-emerald-200',
};

/** Link to the record's admin page when one exists (heroes and their skills for now). */
function recordHref(entry: AuditEntry): string | null {
  const data = entry.newData ?? entry.oldData ?? {};
  if (entry.tableName === 'heroes' && entry.recordId) return `/heroes/${entry.recordId}`;
  if (entry.tableName === 'hero_skills' && typeof data.hero_id === 'string') return `/heroes/${data.hero_id}/skills`;
  return null;
}

export function AuditList({
  entries,
  actors,
  currentUserId,
  t,
  locale,
  showTable = true,
}: {
  entries: AuditEntry[];
  actors: Map<string, string>;
  currentUserId: string;
  t: Dictionary['audit'];
  locale: Locale;
  showTable?: boolean;
}) {
  const time = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const actorName = (id: string | null) => {
    if (!id) return t.system;
    if (id === currentUserId) return t.you;
    return actors.get(id) ?? t.unknownUser;
  };

  return (
    <ol className="flex flex-col divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-surface-deep/60">
      {entries.map((entry) => {
        const event = auditEvent(entry);
        const changes = diffEntry(entry);
        const href = recordHref(entry);
        const label = recordLabel(entry, locale);
        return (
          <li key={entry.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition hover:bg-surface/60 [&::-webkit-details-marker]:hidden">
                <span className={cx('inline-flex min-w-24 justify-center rounded-full border px-2.5 py-0.5 text-xs font-bold', EVENT_TONE[event])}>{t.events[event]}</span>
                {showTable ? <span className="text-xs font-semibold text-faint">{t.tables[entry.tableName as keyof typeof t.tables] ?? entry.tableName}</span> : null}
                <span className="flex min-w-32 flex-1 flex-col">
                  <span className="break-words text-sm font-bold">
                    {href ? (
                      <Link href={href} className="hover:text-violet-200 hover:underline">
                        {label}
                      </Link>
                    ) : (
                      label
                    )}
                  </span>
                  {entry.recordId && entry.recordId !== label ? <span className="ltr-term w-fit break-all font-mono text-[11px] text-faint">{entry.recordId}</span> : null}
                </span>
                <span className="text-xs text-muted">{actorName(entry.actorId)}</span>
                <time dateTime={entry.createdAt} className="font-display text-sm text-muted">
                  {time.format(new Date(entry.createdAt))}
                </time>
                <ChevronDown aria-label={t.details} className="size-4 text-faint transition group-open:rotate-180" />
              </summary>
              <div className="border-t border-line/60 bg-obsidian/40 px-4 py-3">
                {changes.length === 0 ? (
                  <p className="text-xs text-faint">{t.noFieldChanges}</p>
                ) : (
                  // Stacked rows rather than a table: readable at any width and in both directions.
                  <dl className="flex flex-col gap-2 text-xs">
                    {changes.map((c) => (
                      <div key={c.field} className="rounded-lg border border-line/50 bg-surface-deep/60 px-3 py-2">
                        <dt className="ltr-term w-fit font-mono text-[11px] font-semibold text-violet-200">{c.field}</dt>
                        <dd className="mt-1 grid gap-1 sm:grid-cols-2">
                          {entry.action !== 'insert' ? (
                            <p className="break-words">
                              <span className="me-1.5 text-faint">{t.before}:</span>
                              <span className="text-red-200/90">{formatValue(c.before, locale)}</span>
                            </p>
                          ) : null}
                          {entry.action !== 'delete' ? (
                            <p className="break-words">
                              <span className="me-1.5 text-faint">{t.after}:</span>
                              <span className="text-emerald-200/90">{formatValue(c.after, locale)}</span>
                            </p>
                          ) : null}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </details>
          </li>
        );
      })}
    </ol>
  );
}
