import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import { createAchievementAction, toggleAchievementAction, updateAchievementAction } from '@/features/achievements/actions';
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_REWARD_MAX } from '@/features/achievements/domain/achievements';
import { loadAchievementsDashboard, type AchievementRow } from '@/features/achievements/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const INPUT = 'w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink';
const LABEL = 'mb-1 block text-xs font-semibold text-muted';

const ERRORS_AR: Record<string, string> = {
  bad_slug: 'الـ slug لازم يكون حروف إنجليزي صغيرة وأرقام وشرطة (3–64).',
  bad_title: 'العنوان بالعربي والإنجليزي مطلوب (2–80 حرف).',
  bad_category: 'اختار تصنيف من القايمة.',
  bad_icon_url: 'لينك الأيقونة لازم يبدأ بـ https://',
  bad_coins: `الكوينز من 0 لـ ${ACHIEVEMENT_REWARD_MAX}.`,
  bad_xp: `الـ XP من 0 لـ ${ACHIEVEMENT_REWARD_MAX}.`,
  bad_sort_order: 'الترتيب رقم صحيح من 0 لـ 10000.',
  duplicate: 'فيه إنجاز بنفس الـ slug.',
  forbidden: 'مش مسموحلك تعمل التعديل ده.',
  invalid_id: 'إنجاز غير صحيح.',
  not_found: 'الإنجاز مش موجود.',
};

function AchievementFields({ isAr, a }: { isAr: boolean; a?: AchievementRow }) {
  return (
    <>
      <div>
        <label className={LABEL}>Slug</label>
        <input name="slug" required defaultValue={a?.slug} placeholder="hero-scholar" className={`ltr-term ${INPUT}`} />
      </div>
      <div>
        <label className={LABEL}>{isAr ? 'العنوان (عربي)' : 'Title (AR)'}</label>
        <input name="title_ar" required defaultValue={a?.title.ar} placeholder="دارس الأبطال" className={INPUT} />
      </div>
      <div>
        <label className={LABEL}>{isAr ? 'العنوان (إنجليزي)' : 'Title (EN)'}</label>
        <input name="title_en" required defaultValue={a?.title.en} placeholder="Hero Scholar" className={`ltr-term ${INPUT}`} />
      </div>
      <div>
        <label className={LABEL}>{isAr ? 'التصنيف' : 'Category'}</label>
        <select name="category" defaultValue={a?.category ?? 'general'} className={`ltr-term ${INPUT}`}>
          {ACHIEVEMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={LABEL}>{isAr ? 'كوينز' : 'Coins'}</label>
          <input name="coins_reward" type="number" min={0} max={ACHIEVEMENT_REWARD_MAX} defaultValue={a?.coins_reward ?? 50} className={INPUT} />
        </div>
        <div>
          <label className={LABEL}>XP</label>
          <input name="xp_reward" type="number" min={0} max={ACHIEVEMENT_REWARD_MAX} defaultValue={a?.xp_reward ?? 50} className={INPUT} />
        </div>
        <div>
          <label className={LABEL}>{isAr ? 'الترتيب' : 'Order'}</label>
          <input name="sort_order" type="number" min={0} max={10000} defaultValue={a?.sort_order ?? 100} className={INPUT} />
        </div>
      </div>
      <div>
        <label className={LABEL}>{isAr ? 'لينك الأيقونة (اختياري، https)' : 'Icon URL (optional, https)'}</label>
        <input name="icon_url" type="url" defaultValue={a?.icon_url ?? ''} placeholder="https://…" className={`ltr-term ${INPUT}`} />
      </div>
      <div className="md:col-span-3 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className={LABEL}>{isAr ? 'الوصف (عربي)' : 'Description (AR)'}</label>
          <input name="description_ar" defaultValue={a?.description?.ar ?? ''} placeholder="اللاعب يعمل إيه عشان ياخده" className={INPUT} />
        </div>
        <div>
          <label className={LABEL}>{isAr ? 'الوصف (إنجليزي)' : 'Description (EN)'}</label>
          <input name="description_en" defaultValue={a?.description?.en ?? ''} placeholder="How a player earns it" className={`ltr-term ${INPUT}`} />
        </div>
      </div>
    </>
  );
}

export default async function AchievementsAdminPage({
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
  const editId = typeof sp.edit === 'string' ? sp.edit : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const loaded = await loadAchievementsDashboard(db);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? `مقدرناش نحمّل الإنجازات: ${loaded.error}` : `Failed to load achievements: ${loaded.error}`}
      </div>
    );
  }
  const { achievements, earnedCounts, totalEarned } = loaded.data;
  const activeCount = achievements.filter((a) => a.is_active).length;

  return (
    <div className="space-y-8">
      <div className="card-highlight p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-300">MOBA PRO PROGRESSION</p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">{isAr ? 'إدارة الإنجازات' : 'Achievements'}</h1>
        <p className="mt-1 text-sm text-purple-100/90">
          {isAr
            ? 'كل إنجاز بيتدفع مرة واحدة للاعب من السيرفر (كوينز بتتكسب بس + XP). تعديل المكافأة بيأثر على اللي هيكسبوه من دلوقتي بس.'
            : 'Each achievement pays a player once, server-side (earn-only Coins + XP). Changing a reward only affects players who earn it from now on.'}
        </p>
      </div>

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? `تم بنجاح (${notice})` : `Done (${notice})`}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? ERRORS_AR[error] ?? `حصلت مشكلة: ${error}` : `Action failed: ${error}`}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatKpiCard title={isAr ? 'كل الإنجازات' : 'Achievements'} value={achievements.length} accent="purple" />
        <StatKpiCard title={isAr ? 'المفعّلة' : 'Active'} value={activeCount} accent="gold" />
        <StatKpiCard title={isAr ? 'مرات الكسب' : 'Times earned'} value={totalEarned} accent="green" />
      </section>

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">{isAr ? '+ إنجاز جديد' : '+ New achievement'}</h2>
        <form action={createAchievementAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <AchievementFields isAr={isAr} />
          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="btn-esports">
              {isAr ? 'حفظ وتفعيل' : 'Save & activate'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'الإنجازات الحالية' : 'Current achievements'}</h2>
        {achievements.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'مفيش إنجازات لسه. ضيف أول واحد من الفورم اللي فوق.' : 'No achievements yet. Add the first one with the form above.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {achievements.map((a) => (
              <div key={a.id} className={a.is_active ? 'card-gold p-5' : 'card-plain p-5 opacity-75'}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-ink">{isAr ? a.title.ar : a.title.en}</h3>
                    <p className="ltr-term text-xs text-faint">
                      {a.slug} • {a.category} • #{a.sort_order}
                    </p>
                  </div>
                  <StatusPill tone={a.is_active ? 'gold' : 'muted'}>
                    +{a.coins_reward} Coins · +{a.xp_reward} XP
                  </StatusPill>
                </div>
                {a.description ? <p className="mt-2 text-xs text-muted">{isAr ? a.description.ar : a.description.en}</p> : null}
                <p className="mt-3 text-xs text-muted">
                  {isAr ? 'اتكسب:' : 'Earned:'} <strong className="text-success">{earnedCounts.get(a.id) ?? 0}</strong>
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <form action={toggleAchievementAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="next_active" value={String(!a.is_active)} />
                    <button type="submit" className="btn-esports text-xs">
                      {a.is_active ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تفعيل' : 'Activate'}
                    </button>
                  </form>
                </div>

                <details className="mt-4" open={editId === a.id}>
                  <summary className="cursor-pointer text-xs font-bold text-violet-300">{isAr ? 'تعديل' : 'Edit'}</summary>
                  <form action={updateAchievementAction} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                    <input type="hidden" name="id" value={a.id} />
                    <AchievementFields isAr={isAr} a={a} />
                    <div className="md:col-span-3 flex justify-end">
                      <button type="submit" className="btn-gold text-xs">
                        {isAr ? 'حفظ التعديل' : 'Save changes'}
                      </button>
                    </div>
                  </form>
                </details>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
