import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import {
  createMissionAction,
  deleteMissionAction,
  seedStarterMissionsAction,
  toggleMissionAction,
} from '@/features/missions/actions';
import { MISSION_CADENCES, MISSION_EVENT_KEYS } from '@/features/missions/domain/missions';
import { loadMissionsDashboard, type MissionsDashboardData } from '@/features/missions/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function MissionsAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const notice = typeof sp.notice === 'string' ? sp.notice : null;
  const error = typeof sp.error === 'string' ? sp.error : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const loaded = await loadMissionsDashboard(db);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? `تعذر تحميل المهام: ${loaded.error}` : `Failed to load missions: ${loaded.error}`}
      </div>
    );
  }

  const dashboard: MissionsDashboardData = loaded.data;
  const { missions, claimCounts, totalClaims } = dashboard;
  const activeCount = missions.filter((m) => m.is_active).length;

  return (
    <div className="space-y-8">
      <div className="card-highlight flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">MOBA PRO SEASON PASS</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            {isAr ? 'إدارة مهام الـ XP والموسم' : 'XP Missions & Season Progression'}
          </h1>
          <p className="mt-1 text-sm text-purple-100/90">
            {isAr
              ? 'مهام يومية وأسبوعية وموسمية بتدي اللاعبين XP وكوينز. الكوينز بتتكسب بس ومبتتشتريش.'
              : 'Daily, weekly and seasonal missions that reward XP and earn-only Coins (Coins are never sold).'}
          </p>
        </div>
        <form action={seedStarterMissionsAction}>
          <button type="submit" className="btn-gold">
            {isAr ? 'نشر الـ 6 مهام الافتراضية' : 'Seed 6 Starter Missions'}
          </button>
        </form>
      </div>

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? `تم تنفيذ العملية بنجاح (${notice})` : `Action completed (${notice})`}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? `تعذر تنفيذ العملية: ${error}` : `Action failed: ${error}`}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatKpiCard title={isAr ? 'إجمالي المهام' : 'Total Missions'} value={missions.length} accent="purple" />
        <StatKpiCard title={isAr ? 'المهام النشطة حالياً' : 'Active Missions'} value={activeCount} accent="gold" />
        <StatKpiCard title={isAr ? 'إجمالي الاستلامات (Claims)' : 'Total XP Claims'} value={totalClaims} accent="green" />
      </section>

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? '+ إضافة مهمة XP جديدة' : '+ Create XP Mission'}
        </h2>
        <form action={createMissionAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Slug</label>
            <input
              name="slug"
              required
              placeholder="daily-hero-study"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'العنوان (عربي)' : 'Title (AR)'}</label>
            <input
              name="title_ar"
              required
              placeholder="تصفح 3 أبطال ميتا"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'العنوان (إنجليزي)' : 'Title (EN)'}</label>
            <input
              name="title_en"
              required
              placeholder="Explore 3 Meta Heroes"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'التكرار' : 'Cadence'}</label>
            <select name="cadence" defaultValue="daily" className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink">
              {MISSION_CADENCES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'الحدث المرتبط' : 'Event Key'}</label>
            <select name="event_key" defaultValue="daily_login" className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink">
              {MISSION_EVENT_KEYS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'الهدف (1–100)' : 'Target'}</label>
              <input
                name="target_count"
                type="number"
                min={1}
                max={100}
                defaultValue={1}
                required
                className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">XP (1–1000)</label>
              <input
                name="xp_reward"
                type="number"
                min={1}
                max={1000}
                defaultValue={50}
                required
                className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'كوينز (0–10000)' : 'Coins (0–10000)'}</label>
              <input
                name="coins_reward"
                type="number"
                min={0}
                max={10000}
                defaultValue={10}
                className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>

          <div className="md:col-span-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'الوصف (عربي)' : 'Description (AR)'}</label>
              <input
                name="description_ar"
                placeholder="شرح مختصر لما يجب على اللاعب فعله..."
                className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'الوصف (إنجليزي)' : 'Description (EN)'}</label>
              <input
                name="description_en"
                placeholder="Short player instruction..."
                className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="btn-esports">
              {isAr ? 'حفظ وتفعيل المهمة' : 'Save & Activate Mission'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? 'المهام المسجلة' : 'Configured Missions'}
        </h2>
        {missions.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'لا توجد مهام بعد. اضغط زر "نشر الـ 6 مهام الافتراضية" بالأعلى للبدء فوراً.' : 'No missions yet. Click "Seed 6 Starter Missions" above to get started.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {missions.map((m) => (
              <div key={m.id} className={m.is_active ? 'card-gold p-5' : 'card-plain p-5 opacity-75'}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-ink">
                      {isAr ? m.title.ar : m.title.en}
                    </h3>
                    <p className="ltr-term text-xs text-faint">
                      {m.slug} • {m.cadence} • {m.event_key}
                    </p>
                  </div>
                  <StatusPill tone={m.is_active ? 'gold' : 'muted'}>
                    +{m.xp_reward} XP{m.coins_reward > 0 ? ` · +${m.coins_reward} Coins` : ''}
                  </StatusPill>
                </div>

                {m.description ? (
                  <p className="mt-2 text-xs text-muted">{isAr ? m.description.ar : m.description.en}</p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>
                    {isAr ? 'الهدف:' : 'Target:'} <strong className="text-ink">{m.target_count}</strong>
                  </span>
                  <span>
                    {isAr ? 'مرات الاستلام:' : 'Claimed:'}{' '}
                    <strong className="text-success">{claimCounts.get(m.id) ?? 0}</strong>
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <form action={toggleMissionAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="next_active" value={String(!m.is_active)} />
                    <button type="submit" className="btn-esports text-xs">
                      {m.is_active ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'تفعيل' : 'Activate'}
                    </button>
                  </form>
                  <form action={deleteMissionAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <button
                      type="submit"
                      className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-bold text-danger hover:bg-danger/20"
                    >
                      {isAr ? 'حذف' : 'Delete'}
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
