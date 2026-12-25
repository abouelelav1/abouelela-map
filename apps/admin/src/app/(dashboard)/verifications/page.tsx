import { BadgeCheck, CircleAlert, ShieldX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { SubmitButton } from '@/components/ConfirmSubmit';
import { TextArea, TextInput } from '@/components/form';
import { Pager } from '@/components/Pager';
import { Banner, EmptyState, ErrorState, PageHeader, Pill } from '@/components/states';
import { cx } from '@/components/ui';
import { approveVerificationAction, rejectVerificationAction } from '@/features/verifications/actions';
import { isStoragePath, NOTES_MAX, parseVerificationFilters, REJECT_REASON, VERIFICATION_PAGE_SIZE, VERIFICATION_TABS, type VerificationFilters } from '@/features/verifications/domain/verifications';
import { listVerifications } from '@/features/verifications/repository';
import { requireAdmin } from '@/lib/auth/session';
import { DB_ERRORS, type DbError } from '@/lib/db/errors';
import { getI18n } from '@/lib/i18n/server';
import { pageInfo } from '@/lib/paging';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.verifications.title };
}

const SHOT_LABELS = {
  profile: { ar: 'البروفايل وعدد الجيمات', en: 'Profile and total matches' },
  rank: { ar: 'أعلى رانك', en: 'Highest rank' },
  heroes: { ar: 'الأبطال الماينز', en: 'Main heroes' },
} as const;

type Params = Record<string, string | string[] | undefined>;

function query(f: VerificationFilters, page = f.page) {
  const p = new URLSearchParams();
  if (f.tab !== 'pending') p.set('tab', f.tab);
  if (f.q) p.set('q', f.q);
  if (page > 1) p.set('page', String(page));
  return p.toString();
}

export default async function VerificationsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const filters = parseVerificationFilters(params);
  const db = await createSupabaseServerClient();
  const result = db ? await listVerifications(db, filters) : null;
  const v = t.verifications;
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const back = query(filters);

  const one = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x) ?? '';
  const notice = one(params.notice);
  const error = one(params.error);
  const errorText =
    error in v.errors ? v.errors[error as keyof typeof v.errors] : (DB_ERRORS as readonly string[]).includes(error) ? t.dbErrors[error as DbError] : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={v.title} subtitle={v.subtitle} />

      {notice === 'approved' || notice === 'rejected' ? <Banner tone="success">{v.notices[notice]}</Banner> : null}
      {errorText ? <Banner tone="danger">{errorText}</Banner> : null}

      <nav aria-label={v.title} className="flex flex-wrap gap-2">
        {VERIFICATION_TABS.map((tab) => {
          const active = tab === filters.tab;
          const href = `/verifications${tab === 'pending' ? '' : `?tab=${tab}`}`;
          return (
            <Link
              key={tab}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'inline-flex h-9 items-center gap-2 rounded-full border px-4 text-xs font-bold transition',
                active ? 'border-primary/60 bg-primary/15 text-ink' : 'border-line text-muted hover:text-ink',
              )}
            >
              {v.tabs[tab]}
              {tab === 'pending' && result?.ok && result.data.pendingCount > 0 ? (
                <span className="rounded-md bg-gold/20 px-1.5 font-display text-xs text-gold-hi">{result.data.pendingCount}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <form method="get" role="search" className="flex flex-wrap items-end gap-2">
        {filters.tab !== 'pending' ? <input type="hidden" name="tab" value={filters.tab} /> : null}
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
          {v.search}
          <TextInput name="q" defaultValue={filters.q} inputMode="numeric" dir="ltr" className="w-56 font-mono" maxLength={20} />
        </label>
        <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold">
          {v.searchButton}
        </button>
        {filters.q ? (
          <a href={`/verifications${filters.tab === 'pending' ? '' : `?tab=${filters.tab}`}`} className="inline-flex h-11 items-center px-3 text-sm font-semibold text-muted hover:text-ink">
            {v.clear}
          </a>
        ) : null}
      </form>

      {!result || !result.ok ? (
        <ErrorState title={v.loadError} body={t.dbErrors[result && !result.ok ? result.error : 'network']} retryHref={`/verifications?${back}`} retryLabel={t.common.retry} />
      ) : result.data.items.length === 0 ? (
        <EmptyState title={v.emptyTitle} body={filters.tab === 'pending' ? v.emptyPending : undefined} variant={filters.q ? 'search' : 'empty'} />
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {result.data.items.map((item) => {
              const legacy = !isStoragePath(item.screenshotPath, item.userId) && /^https:\/\//.test(item.screenshotPath);
              const clash = result.data.clashes.has(item.id);
              return (
                <li key={item.id} className="card-plain grid gap-5 p-5 lg:grid-cols-[minmax(0,320px)_1fr]">
                  <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
                    {item.shots.map(({ kind, path }) => {
                      const url = path ? result.data.screenshots.get(path) : undefined;
                      const label = SHOT_LABELS[kind][locale === 'ar' ? 'ar' : 'en'];
                      return (
                        <figure key={kind} className="flex flex-col gap-1">
                          <figcaption className="text-xs font-bold text-muted">{label}</figcaption>
                          {url ? (
                            <a href={url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-xl border border-line bg-obsidian">
                              <img loading="lazy" decoding="async" src={url} alt={`${label} ${item.playerId}`} className="max-h-[260px] w-full object-contain transition group-hover:opacity-90" />
                            </a>
                          ) : (
                            <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-line px-2 text-center text-xs text-muted">{v.noScreenshot}</div>
                          )}
                        </figure>
                      );
                    })}
                    {legacy ? (
                      <a href={item.screenshotPath} target="_blank" rel="noopener noreferrer nofollow" className="text-xs text-amber-200 hover:underline">
                        {v.legacyLink}
                      </a>
                    ) : null}
                  </div>

                  <div className="flex min-w-0 flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold">{result.data.names.get(item.userId) ?? item.userId.slice(0, 8)}</h2>
                      {item.effectiveStatus === 'approved' ? (
                        <Pill tone="gold">
                          <BadgeCheck aria-hidden className="me-1 size-3" />
                          {item.daysLeft !== null ? v.daysLeft.replace('{{days}}', String(item.daysLeft)) : v.tabs.approved}
                        </Pill>
                      ) : item.effectiveStatus === 'rejected' ? (
                        <Pill>
                          <ShieldX aria-hidden className="me-1 size-3" />
                          {v.tabs.rejected}
                        </Pill>
                      ) : item.effectiveStatus === 'expired' ? (
                        <Pill>{v.tabs.expired}</Pill>
                      ) : (
                        <Pill tone="purple">{v.tabs.pending}</Pill>
                      )}
                    </div>

                    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                      <Field label={v.playerId} value={<span className="ltr-term font-mono">{item.playerId}</span>} />
                      <Field label={v.serverId} value={<span className="ltr-term font-mono">{item.serverId}</span>} />
                      <Field label={v.matches} value={<span className="font-display text-base font-bold">{new Intl.NumberFormat('en').format(item.totalMatches)}</span>} />
                      <Field label={v.roles} value={item.roles.length ? item.roles.map((r) => (r in t.game.lanes ? t.game.lanes[r as keyof typeof t.game.lanes] : r)).join(' · ') : '—'} />
                      <Field
                        label={v.heroes}
                        value={item.heroIds.length ? item.heroIds.map((id) => result.data.heroNames.get(id)?.[locale] ?? id).join(' · ') : '—'}
                      />
                      <Field label={v.submitted} value={date.format(new Date(item.createdAt))} />
                      {item.reviewedAt ? <Field label={v.reviewed} value={date.format(new Date(item.reviewedAt))} /> : null}
                      {item.expiresAt && item.daysLeft !== null ? <Field label={v.expires} value={date.format(new Date(item.expiresAt))} /> : null}
                    </dl>

                    {item.reviewerNotes ? (
                      <p className="rounded-xl border border-line bg-obsidian/40 px-3 py-2 text-sm">
                        <span className="me-2 text-xs font-bold text-muted">{v.reviewerNote}:</span>
                        {item.reviewerNotes}
                      </p>
                    ) : null}

                    {clash ? (
                      <p role="alert" className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-red-100">
                        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                        {v.clashWarning}
                      </p>
                    ) : null}

                    {item.status === 'pending' ? (
                      <div className="grid gap-4 md:grid-cols-2">
                        <form action={approveVerificationAction} className="flex flex-col gap-2 rounded-xl border border-success/30 bg-success/5 p-3">
                          <input type="hidden" name="id" value={item.id} />
                          <input type="hidden" name="back" value={back} />
                          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                            {v.notes}
                            <TextInput name="notes" maxLength={NOTES_MAX} />
                          </label>
                          <SubmitButton variant="gold" pendingLabel={t.forms.saving}>
                            <BadgeCheck aria-hidden className="size-4" />
                            {v.approve}
                          </SubmitButton>
                        </form>
                        <form action={rejectVerificationAction} className="flex flex-col gap-2 rounded-xl border border-danger/30 bg-danger/5 p-3">
                          <input type="hidden" name="id" value={item.id} />
                          <input type="hidden" name="back" value={back} />
                          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                            {v.reason}
                            <TextArea name="reason" rows={2} required minLength={REJECT_REASON.min} maxLength={REJECT_REASON.max} placeholder={v.reasonPlaceholder} />
                          </label>
                          <SubmitButton variant="ghost" pendingLabel={t.forms.saving}>
                            <ShieldX aria-hidden className="size-4" />
                            {v.reject}
                          </SubmitButton>
                        </form>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          <Pager info={pageInfo(result.data.total, filters.page, VERIFICATION_PAGE_SIZE)} isAr={locale === 'ar'} noun={['طلب', 'requests']} hrefFor={(p) => `/verifications?${query(filters, p)}`} />
        </>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="truncate">{value}</dd>
    </div>
  );
}
