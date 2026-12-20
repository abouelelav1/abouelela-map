import { redirect } from 'next/navigation';

import { StatKpiCard } from '@/components/EsportsUi';
import { importPatchAction, syncNowAction } from '@/features/official/actions';
import { loadOfficialOverview } from '@/features/official/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const ERRORS: Record<string, { ar: string; en: string }> = {
  sync_failed: { ar: 'معرفناش نبدأ المزامنة.', en: 'Could not start the sync.' },
  bad_version: { ar: 'رقم الباتش لازم يكون زي 2.2.38', en: 'Version must look like 2.2.38' },
  empty_text: { ar: 'الصق نص الباتش الأول.', en: 'Paste the patch notes first.' },
  no_adjustments: { ar: 'ملقيناش قسم "Hero Adjustments" في النص.', en: 'No "Hero Adjustments" section found.' },
  import_failed: { ar: 'حصلت مشكلة في الاستيراد.', en: 'Import failed.' },
};

function when(iso: string | null, isAr: boolean) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(new Date(iso));
}

export default async function OfficialDataPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : null);
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const o = await loadOfficialOverview(db);
  const pending = o.patches.filter((p) => p.heroCount === 0);
  const error = str('error');

  return (
    <div className="space-y-6">
      <div className="card-highlight p-6">
        <h1 className="font-display text-2xl font-bold text-white">{isAr ? 'الداتا الرسمية من mobilelegends.com' : 'Official data from mobilelegends.com'}</h1>
        <p className="mt-1 text-sm text-purple-100/90">
          {isAr
            ? 'الإحصائيات (فوز/اختيار/بان لكل رانك)، الكاونترات، المهارات والقصة بتتحدث لوحدها كل 3 ساعات. تفاصيل الباتش بتتلصق هنا.'
            : 'Stats per rank, counters, skills and lore refresh every 3 hours. Patch details are pasted here.'}
        </p>
      </div>

      {str('notice') === 'sync_started' ? <div className="card-plain p-4 text-sm text-success">{isAr ? 'المزامنة بدأت — النتايج هتظهر خلال 5 دقايق.' : 'Sync started — results within 5 minutes.'}</div> : null}
      {str('notice') === 'imported' ? (
        <div className="card-plain p-4 text-sm text-success">
          {isAr ? `اتسجل باتش ${str('v')}: ${str('heroes')} بطل (${str('buffs')} بف، ${str('nerfs')} نيرف).` : `Imported ${str('v')}: ${str('heroes')} heroes (${str('buffs')} buffs, ${str('nerfs')} nerfs).`}
        </div>
      ) : null}
      {error ? <div className="card-plain p-4 text-sm text-danger">{(ERRORS[error] ?? ERRORS.import_failed!)[isAr ? 'ar' : 'en']}</div> : null}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatKpiCard title={isAr ? 'أبطال' : 'Heroes'} value={String(o.heroes)} />
        <StatKpiCard title={isAr ? 'صفوف إحصائيات' : 'Stat rows'} value={String(o.statsRows)} />
        <StatKpiCard title={isAr ? 'آخر تحديث' : 'Last synced'} value={when(o.lastSyncedAt, isAr)} />
        <StatKpiCard title={isAr ? 'طلبات فشلت (7 أيام)' : 'Failed requests (7d)'} value={String(o.failedRequests)} />
      </section>

      <form action={syncNowAction}>
        <button type="submit" className="btn-esports">{isAr ? 'حدّث دلوقتي' : 'Sync now'}</button>
      </form>

      <section className="card p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'الباتشات' : 'Patches'}</h2>
        {pending.length ? (
          <p className="text-sm text-amber-300">
            {isAr ? `باتش جديد محتاج تفاصيل: ${pending.map((p) => p.version).join('، ')} — افتحه في الموقع وانسخ النص والصقه تحت.` : `New patch needs details: ${pending.map((p) => p.version).join(', ')}`}
          </p>
        ) : null}
        <ul className="space-y-1 text-sm">
          {o.patches.map((p) => (
            <li key={p.version} className="flex justify-between gap-3 text-ink">
              <span className="ltr-term">{p.title}</span>
              <span className="text-muted">
                {p.heroCount ? (isAr ? `${p.heroCount} بطل` : `${p.heroCount} heroes`) : isAr ? 'من غير تفاصيل' : 'no details'} · {when(p.publishedAt, isAr)}
              </span>
            </li>
          ))}
        </ul>
        <form action={importPatchAction} className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <input name="version" required placeholder="2.2.38" defaultValue={pending[0]?.version ?? ''} className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink" />
            <input name="date" type="date" className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink" />
          </div>
          <textarea
            name="text"
            required
            rows={10}
            placeholder={isAr ? 'الصق نص الباتش كله من الموقع (لازم يكون فيه "2. Hero Adjustments")' : 'Paste the whole patch notes text (must include "Hero Adjustments")'}
            className="w-full rounded-xl border border-line bg-surface-deep p-3 text-sm text-ink"
          />
          <button type="submit" className="btn-gold">{isAr ? 'استورد الباتش' : 'Import patch'}</button>
        </form>
      </section>
    </div>
  );
}
