import { createSupabaseServerClient } from '@/lib/supabase/server';

const TEXT: Record<string, { ar: string; en: string }> = {
  stats_stale: { ar: 'إحصائيات اللعبة الرسمية وقفت عن التحديث', en: 'Official statistics stopped updating' },
  snapshot_missing: { ar: 'النسخة اليومية للقاعدة متعملتش', en: 'The daily database copy is missing' },
  jobs_failing: { ar: 'مهام مجدولة بتفشل', en: 'Scheduled jobs are failing' },
  reports_waiting: { ar: 'بلاغات مستنية من أكتر من 24 ساعة', en: 'Reports waiting more than 24 hours' },
  disputes_waiting: { ar: 'اعتراضات ماتشات مستنية من أكتر من 24 ساعة', en: 'Match disputes waiting more than 24 hours' },
};

/** Problems found by the hourly database self-check (migration 044). Nothing is shown when all is well. */
export async function OpsAlerts({ isAr }: { isAr: boolean }) {
  const db = await createSupabaseServerClient();
  if (!db) return null;
  const { data } = await db.from('ops_alerts').select('kind, detail, first_seen_at').order('first_seen_at');
  const rows = (data ?? []) as { kind: string; detail: { count?: number }; first_seen_at: string }[];
  if (!rows.length) return null;
  const when = new Intl.DateTimeFormat(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' });
  return (
    <section role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4">
      <h2 className="font-bold">{isAr ? 'محتاج انتباهك' : 'Needs your attention'}</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {rows.map((r) => (
          <li key={r.kind}>
            {TEXT[r.kind]?.[isAr ? 'ar' : 'en'] ?? r.kind}
            {r.detail?.count ? ` (${r.detail.count})` : ''} · <span className="text-muted">{when.format(new Date(r.first_seen_at))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
