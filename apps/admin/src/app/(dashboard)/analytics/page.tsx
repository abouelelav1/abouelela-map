import { redirect } from 'next/navigation';

import { StatKpiCard } from '@/components/EsportsUi';
import { activeSummary, funnelRows, pct, retentionTotals } from '@/features/analytics/domain/analytics';
import { loadAnalyticsDashboard } from '@/features/analytics/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const TH = 'px-3 py-2 text-start text-xs font-semibold text-muted';
const TD = 'px-3 py-2 text-sm text-ink';

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const days = sp.days === '7' ? 7 : sp.days === '90' ? 90 : 30;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const loaded = await loadAnalyticsDashboard(db, days);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? `مقدرناش نحمّل الإحصائيات: ${loaded.error}` : `Failed to load analytics: ${loaded.error}`}
      </div>
    );
  }
  const { daily, topEvents, topScreens, retention, funnels } = loaded.data;
  const summary = activeSummary(daily);
  const today = new Date().toISOString().slice(0, 10);
  const ret = retentionTotals(retention, today);
  const maxInstalls = Math.max(1, ...daily.map((d) => d.installs));
  const empty = daily.length === 0;

  return (
    <div className="space-y-8">
      <div className="card-highlight p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-300">GROWTH ANALYTICS</p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">{isAr ? 'إحصائيات التطبيق' : 'App analytics'}</h1>
        <p className="mt-1 text-sm text-purple-100/90">
          {isAr
            ? 'أرقام مجمّعة بس: أجهزة نشطة، وشاشات، ورجوع، ومسارات. مفيش أي بيانات شخصية.'
            : 'Aggregates only: active installs, screens, retention and funnels. No personal data.'}
        </p>
        <nav className="mt-4 flex gap-2 text-xs">
          {[7, 30, 90].map((d) => (
            <a key={d} href={`/analytics?days=${d}`} className={d === days ? 'btn-gold' : 'btn-esports'}>
              {isAr ? `آخر ${d} يوم` : `Last ${d} days`}
            </a>
          ))}
        </nav>
      </div>

      {empty ? (
        <div className="card-plain p-6 text-sm text-muted">
          {isAr
            ? 'لسه مفيش أحداث. الأرقام هتبدأ تظهر أول ما الناس تفتح نسخة التطبيق اللي فيها الإحصائيات.'
            : 'No events yet. Numbers appear once people open an app build with analytics.'}
        </div>
      ) : null}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatKpiCard title={isAr ? 'أجهزة نشطة النهارده' : 'Active installs today'} value={summary.today} accent="purple" />
        <StatKpiCard title={isAr ? 'مسجلين النهارده' : 'Signed-in today'} value={summary.todayUsers} accent="gold" />
        <StatKpiCard title={isAr ? 'متوسط يومي (7)' : 'Daily avg (7)'} value={summary.avg7} accent="purple" />
        <StatKpiCard title={isAr ? 'رجوع D1 / D7' : 'Return D1 / D7'} value={`${ret.d1} / ${ret.d7}`} accent="green" />
        <StatKpiCard title={isAr ? 'رجوع D30' : 'Return D30'} value={ret.d30} accent="green" />
      </section>

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'الأجهزة النشطة يومياً' : 'Daily active installs'}</h2>
        <div className="mt-4 flex h-40 items-end gap-1" role="img" aria-label={isAr ? 'رسم الأجهزة النشطة يومياً' : 'Daily active installs chart'}>
          {daily.map((d) => (
            <div key={d.day} className="flex-1 rounded-t bg-violet-500/70" style={{ height: `${Math.max(4, (d.installs / maxInstalls) * 100)}%` }} title={`${d.day}: ${d.installs}`} />
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'أكتر الشاشات' : 'Top screens'}</h2>
          <table className="mt-3 w-full">
            <thead><tr><th className={TH}>{isAr ? 'الشاشة' : 'Screen'}</th><th className={TH}>{isAr ? 'مشاهدات' : 'Views'}</th><th className={TH}>{isAr ? 'خروج منها' : 'Exits'}</th></tr></thead>
            <tbody>
              {topScreens.map((s) => (
                <tr key={s.screen} className="border-t border-line">
                  <td className={`${TD} ltr-term`}>{s.screen}</td><td className={TD}>{s.views}</td><td className={TD}>{s.exits} ({pct(s.exits, s.views)})</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card p-6">
          <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'أكتر الميزات استخداماً' : 'Top features'}</h2>
          <table className="mt-3 w-full">
            <thead><tr><th className={TH}>{isAr ? 'الحدث' : 'Event'}</th><th className={TH}>{isAr ? 'مرات' : 'Count'}</th><th className={TH}>{isAr ? 'أجهزة' : 'Installs'}</th></tr></thead>
            <tbody>
              {topEvents.map((e) => (
                <tr key={e.name} className="border-t border-line">
                  <td className={`${TD} ltr-term`}>{e.name}</td><td className={TD}>{e.events}</td><td className={TD}>{e.installs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {funnels.map((f) => (
          <div key={f.key} className="card p-6">
            <h2 className="font-display text-base font-bold text-ink">{isAr ? f.ar : f.en}</h2>
            <ol className="mt-3 space-y-2">
              {funnelRows(f.steps).map((s) => (
                <li key={s.step} className="flex items-center justify-between text-sm">
                  <span className="ltr-term text-ink">{s.step}. {s.name}</span>
                  <span className="text-muted">{s.installs} · {s.fromPrevious}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'الرجوع حسب يوم أول فتح' : 'Retention by first day'}</h2>
        <table className="mt-3 w-full">
          <thead><tr><th className={TH}>{isAr ? 'اليوم' : 'Cohort'}</th><th className={TH}>{isAr ? 'أجهزة' : 'Installs'}</th><th className={TH}>D1</th><th className={TH}>D7</th><th className={TH}>D30</th></tr></thead>
          <tbody>
            {[...retention].reverse().map((r) => (
              <tr key={r.cohort} className="border-t border-line">
                <td className={`${TD} ltr-term`}>{r.cohort}</td><td className={TD}>{r.installs}</td>
                <td className={TD}>{pct(r.d1, r.installs)}</td><td className={TD}>{pct(r.d7, r.installs)}</td><td className={TD}>{pct(r.d30, r.installs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
