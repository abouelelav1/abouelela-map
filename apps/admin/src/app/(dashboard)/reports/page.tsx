import { COMMUNITY_MEDIA_BUCKET } from '@abouelela/shared';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { StatusPill } from '@/components/EsportsUi';
import { Pager } from '@/components/Pager';
import { resolveReportAction } from '@/features/reports/actions';
import { groupReports, parseReportStatus, REPORT_FILTERS, snapshotText, type Decision, type ReportStatus } from '@/features/reports/domain/reports';
import { loadReports } from '@/features/reports/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { paginate, parsePage, withPage } from '@/lib/paging';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type Pair = readonly [ar: string, en: string];
const STATUS: Record<ReportStatus, Pair> = {
  open: ['مفتوحة', 'Open'],
  actioned: ['اتاخد فيها إجراء', 'Actioned'],
  dismissed: ['مرفوضة', 'Dismissed'],
};
const TARGETS: Record<string, Pair> = { player: ['لاعب', 'Player'], lfg_post: ['إعلان LFG', 'LFG post'], team: ['فريق', 'Team'], community_post: ['منشور في المجتمع', 'Community post'], community_comment: ['تعليق في المجتمع', 'Community comment'] };
const REASONS: Record<string, Pair> = {
  harassment: ['إساءة أو مضايقة', 'Harassment'],
  hate: ['كراهية أو عنصرية', 'Hate'],
  sexual: ['محتوى جنسي', 'Sexual content'],
  spam: ['سبام أو نصب', 'Spam or scam'],
  cheating: ['غش أو هاك', 'Cheating'],
  impersonation: ['انتحال شخصية', 'Impersonation'],
  other: ['سبب تاني', 'Other'],
};
const REMOVE: Record<string, Pair> = {
  player: ['امسح النبذة والصورة', 'Clear bio and photo'],
  lfg_post: ['اقفل الإعلان', 'Take the post down'],
  community_post: ['شيل المنشور وصورته', 'Take the post and its picture down'],
  community_comment: ['امسح التعليق', 'Delete the comment'],
  team: ['غيّر اسم الفريق لاسم محايد', 'Reset the team name'],
};
const ERRORS: Record<string, Pair> = {
  bad_note: ['اكتب سبب القرار (3–200 حرف).', 'Write the reason for the decision (3–200).'],
  bad_decision: ['اختار قرار.', 'Choose a decision.'],
  forbidden: ['مش مسموحلك تاخد القرار ده.', 'You are not allowed to do this.'],
  invalid: ['البلاغ ده اتاخد فيه قرار قبل كده.', 'This report was already decided.'],
  not_found: ['البلاغ مش موجود.', 'Report not found.'],
  file_left: ['المنشور اتشال، بس ملف الصورة ماتمسحش. امسحه من صفحة المجتمع.', 'The post is down, but its picture file is still stored. Delete it from the Community page.'],
};

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [, { locale }, db] = await Promise.all([requireAdmin(), getI18n(), createSupabaseServerClient()]);
  const isAr = locale === 'ar';
  const tr = (pair: Pair) => pair[isAr ? 0 : 1];
  const sp = await searchParams;
  const status = parseReportStatus(typeof sp.status === 'string' ? sp.status : undefined);
  const error = typeof sp.error === 'string' ? sp.error : null;

  if (!db) redirect('/not-configured');
  const loaded = await loadReports(db, status);
  if (!loaded.ok) {
    return <div className="card p-6 text-sm text-danger">{tr(['مقدرناش نحمّل البلاغات. حدّث الصفحة وجرّب تاني.', 'Could not load reports. Refresh and try again.'])}</div>;
  }
  const { rows, total } = loaded.data;
  const paged = paginate(groupReports(rows), parsePage(sp.page), 10);
  const groups = paged.rows;
  const buttons = (type: string): { value: Decision; label: Pair; className: string }[] => [
    { value: 'remove', label: REMOVE[type] ?? ['امسح المحتوى', 'Remove'], className: 'btn-gold text-xs' },
    { value: 'action', label: ['اتعاملت معاه من ملف اللاعب', 'Handled from the player file'], className: 'btn-esports text-xs' },
    { value: 'dismiss', label: ['مفيش مخالفة', 'No violation'], className: 'btn-esports text-xs' },
  ];

  return (
    <div className="space-y-6">
      <div className="page-head">
        <h1 className="text-2xl font-bold text-ink">{tr(['البلاغات', 'Reports'])}</h1>
        <p className="mt-1 text-sm text-muted">
          {tr([
            'القرار الواحد بيقفل كل البلاغات على نفس المحتوى، وبيتسجل في سجل التعديلات. تغيير اسم اللاعب أو إيقافه من ملفه.',
            'One decision closes every report about the same content and is written to the audit log. Rename or suspend a player from their file.',
          ])}
        </p>
      </div>

      {sp.notice === 'decided' ? <div role="status" className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">{tr(['القرار اتسجل.', 'Decision saved.'])}</div> : null}
      {error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {tr(ERRORS[error] ?? ['حصلت مشكلة والقرار متسجلش. جرّب تاني.', 'Something went wrong and nothing was saved. Try again.'])}
        </div>
      ) : null}

      <nav className="flex flex-wrap gap-2" aria-label={tr(['حالة البلاغات', 'Report status'])}>
        {REPORT_FILTERS.map((f) => (
          <Link
            key={f}
            href={`/reports?status=${f}`}
            aria-current={f === status ? 'page' : undefined}
            className={`rounded-xl border px-4 py-2 text-sm font-bold ${f === status ? 'border-primary/50 bg-primary/15 text-ink' : 'border-line text-muted'}`}
          >
            {tr(STATUS[f])}
          </Link>
        ))}
      </nav>
      {total > rows.length ? (
        <p className="text-sm text-muted">{tr([`ظاهر ${rows.length} بلاغ من ${total}.`, `Showing ${rows.length} of ${total} reports.`])}</p>
      ) : null}

      {groups.length === 0 ? <div className="card-plain p-6 text-sm text-muted">{tr(['مفيش بلاغات هنا.', 'No reports here.'])}</div> : null}
      {groups.map(({ key, first, reports }) => (
        <section key={key} className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <StatusPill tone="purple">{tr(TARGETS[first.target_type] ?? [first.target_type, first.target_type])}</StatusPill>
            <span className="text-sm font-bold text-ink">{tr([`${reports.length} بلاغ`, `${reports.length} report(s)`])}</span>
            <Link href={`/users/${first.reported_user_id}`} className="text-xs font-bold text-violet-300">
              {tr(first.target_type === 'team' ? ['ملف الكابتن', 'Captain file'] : ['ملف اللاعب', 'Player file'])}
            </Link>
          </div>

          <div className="card-plain space-y-1 p-4">
            <p className="text-xs font-semibold text-muted">{tr(['النص وقت البلاغ', 'Text when it was reported'])}</p>
            {snapshotText(first.snapshot).map((line, i) => (
              <p key={i} dir="auto" className="whitespace-pre-wrap break-words text-sm text-ink">{line}</p>
            ))}
            {first.target_type === 'community_post' && first.status === 'open' && typeof first.snapshot.image === 'string' ? (
              <img loading="lazy" decoding="async" src={db.storage.from(COMMUNITY_MEDIA_BUCKET).getPublicUrl(first.snapshot.image).data.publicUrl} alt={tr(['الصورة المبلّغ عنها', 'Reported picture'])} className="mt-2 max-h-80 rounded-xl" />
            ) : null}
          </div>

          <ul className="space-y-1 text-sm">
            {reports.map((r) => (
              <li key={r.id} className="text-muted">
                <span className="font-semibold text-ink">{tr(REASONS[r.reason] ?? [r.reason, r.reason])}</span>
                {' • '}
                <time dateTime={r.created_at}>{new Date(r.created_at).toLocaleString(isAr ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo' })}</time>
                {r.details ? <span dir="auto" className="block break-words">{r.details}</span> : null}
              </li>
            ))}
          </ul>

          {first.status === 'open' ? (
            <form action={resolveReportAction} className="space-y-3">
              <input type="hidden" name="id" value={first.id} />
              <label className="block text-xs font-semibold text-muted">
                {tr(['سبب القرار (مطلوب)', 'Reason for the decision (required)'])}
                <input name="note" required minLength={3} maxLength={200} className="mt-1 w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink" />
              </label>
              <div className="flex flex-wrap gap-2">
                {buttons(first.target_type).map((b) => (
                  <button key={b.value} type="submit" name="decision" value={b.value} className={b.className}>{tr(b.label)}</button>
                ))}
              </div>
            </form>
          ) : (
            <p dir="auto" className="text-sm text-muted">{first.resolution_note}</p>
          )}
        </section>
      ))}
      <Pager info={paged} isAr={isAr} noun={['بلاغ مجمّع', 'reported items']} hrefFor={(p) => withPage('/reports', { status }, p)} />
    </div>
  );
}
