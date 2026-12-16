import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import { sendBroadcastAction } from '@/features/notifications/actions';
import {
  loadNotificationsDashboard,
  type NotificationsDashboardData,
} from '@/features/notifications/dispatcher';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function NotificationsAdminPage({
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

  const loaded = await loadNotificationsDashboard(db);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? `تعذر تحميل سجل الإشعارات: ${loaded.error}` : `Failed to load notifications: ${loaded.error}`}
      </div>
    );
  }

  const dashboard: NotificationsDashboardData = loaded.data;
  const { recent, activeTokensCount, totalSentCount, unreadCount, migrationReady } = dashboard;

  return (
    <div className="space-y-8">
      <div className="card-highlight flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">MOBA PRO PUSH ENGINE</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            {isAr ? 'مركز الإشعارات اللحظية والبث العام' : 'Push Notifications & Broadcast Center'}
          </h1>
          <p className="mt-1 text-sm text-purple-100/90">
            {isAr
              ? 'يتم إرسال إشعارات تلقائية عند قبول التوثيق وتوليد جداول البطولات والرد على الدعم، ويمكنك إرسال إعلان فوري من هنا.'
              : 'Automatic alerts trigger on verification, brackets, matches & support replies — plus instant announcements below.'}
          </p>
        </div>
      </div>

      {!migrationReady ? (
        <div className="rounded-xl border border-gold/50 bg-gold/10 p-4 text-sm text-gold-hi">
          {isAr
            ? 'تنبيه: شغّل ملف supabase/migrations/014_push_notifications.sql في Supabase SQL Editor لتفعيل جداول الإشعارات.'
            : 'Notice: Run supabase/migrations/014_push_notifications.sql in Supabase SQL Editor to enable notifications tables.'}
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? 'تم إرسال الإشعار بنجاح!' : 'Notification sent successfully!'}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? `تعذر الإرسال: ${error}` : `Failed to send: ${error}`}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatKpiCard
          title={isAr ? 'أجهزة Expo Push النشطة' : 'Active Push Devices'}
          value={activeTokensCount}
          accent="gold"
        />
        <StatKpiCard
          title={isAr ? 'إجمالي الإشعارات المرسلة' : 'Total Sent Notifications'}
          value={totalSentCount}
          accent="purple"
        />
        <StatKpiCard
          title={isAr ? 'إشعارات غير مقروءة' : 'Unread In-App Alerts'}
          value={unreadCount}
          accent="green"
        />
      </section>

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? '+ إرسال إعلان أو إشعار فوري' : '+ Send Announcement / Test Push'}
        </h2>
        <form action={sendBroadcastAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'الجمهور المستهدف' : 'Target Audience'}
            </label>
            <select
              name="audience"
              defaultValue="self"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            >
              <option value="self">{isAr ? 'حسابي فقط (إشعار تجريبي)' : 'My Account Only (Test)'}</option>
              <option value="verified">{isAr ? 'اللاعبون الموثقون موسمياً فقط' : 'Verified Players Only'}</option>
              <option value="all">{isAr ? 'جميع اللاعبين المسجلين' : 'All Registered Players'}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'مسار الفتح داخل التطبيق (اختياري)' : 'In-App Route (optional)'}
            </label>
            <select
              name="route"
              defaultValue="/tournaments"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            >
              <option value="/tournaments">/tournaments (البطولات)</option>
              <option value="/missions">/missions (مهام الـ XP)</option>
              <option value="/lfg">/lfg (البحث عن لاعبين)</option>
              <option value="/account/verify">/account/verify (التوثيق)</option>
              <option value="">بدون مسار محدد</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'العنوان (عربي)' : 'Title (AR)'}</label>
            <input
              name="title_ar"
              required
              placeholder="بطولة MOBA PRO الجديدة فتحت!"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'العنوان (إنجليزي)' : 'Title (EN)'}</label>
            <input
              name="title_en"
              required
              placeholder="New MOBA PRO Tournament Open!"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'نص الإشعار (عربي)' : 'Message (AR)'}</label>
            <textarea
              name="body_ar"
              required
              rows={2}
              placeholder="التسجيل متاح الآن لفرق 5v5 وجوائز الموسم..."
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'نص الإشعار (إنجليزي)' : 'Message (EN)'}</label>
            <textarea
              name="body_en"
              required
              rows={2}
              placeholder="Registration is now live for 5v5 squads..."
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button type="submit" className="btn-gold">
              {isAr ? 'إرسال الإشعار الآن' : 'Dispatch Notification'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? 'آخر الإشعارات المرسلة' : 'Recent Notifications Log'}
        </h2>
        {recent.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'لا توجد إشعارات مسجلة بعد.' : 'No notifications sent yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {recent.map((n) => (
              <div key={n.id} className="card-plain flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{isAr ? n.title.ar : n.title.en}</p>
                  <p className="mt-0.5 text-xs text-muted">{isAr ? n.body.ar : n.body.en}</p>
                  <p className="ltr-term mt-1 text-[11px] text-faint">
                    {n.kind} • {new Date(n.created_at).toLocaleString()} {n.route ? `• ${n.route}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill tone={n.push_sent_at ? 'gold' : 'muted'}>
                    {n.push_sent_at ? 'Push ✓' : 'In-App'}
                  </StatusPill>
                  <StatusPill tone={n.read_at ? 'win' : 'purple'}>
                    {n.read_at ? (isAr ? 'مقروء' : 'Read') : isAr ? 'جديد' : 'Unread'}
                  </StatusPill>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
