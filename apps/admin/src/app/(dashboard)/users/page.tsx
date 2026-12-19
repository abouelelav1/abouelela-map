import Link from 'next/link';
import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import { normalizeQuery, pageCount, parseFilter, parsePage, USER_FILTERS, type UserFilter } from '@/features/users/domain/users';
import { loadUserStats, searchUsers } from '@/features/users/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const FILTER_LABELS: Record<UserFilter, { ar: string; en: string }> = {
  all: { ar: 'الكل', en: 'All' },
  suspended: { ar: 'الموقوفين', en: 'Suspended' },
  new: { ar: 'جداد (7 أيام)', en: 'New (7 days)' },
  verified: { ar: 'موثّقين', en: 'Verified' },
  admins: { ar: 'الأدمنز', en: 'Admins' },
};

const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n);

function dateText(iso: string | null, isAr: boolean): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeZone: 'Africa/Cairo' }).format(new Date(iso));
}

function href(q: string, filter: UserFilter, page: number): string {
  const p = new URLSearchParams();
  if (q) p.set('q', q);
  if (filter !== 'all') p.set('filter', filter);
  if (page > 1) p.set('page', String(page));
  const s = p.toString();
  return s ? `/users?${s}` : '/users';
}

export default async function UsersAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const q = normalizeQuery(sp.q);
  const filter = parseFilter(sp.filter);
  const page = parsePage(sp.page);
  const error = typeof sp.error === 'string' ? sp.error : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const [statsRes, listRes] = await Promise.all([loadUserStats(db), searchUsers(db, q, filter, page)]);

  if (!listRes.ok) {
    return (
      <div role="alert" className="card p-6 text-sm text-danger">
        {isAr ? `مقدرناش نحمّل المستخدمين (${listRes.error}). جرّب تاني.` : `Could not load users (${listRes.error}). Try again.`}
      </div>
    );
  }
  const { rows, total } = listRes.data;
  const pages = pageCount(total);
  const stats = statsRes.ok ? statsRes.data : null;
  const maxSignups = stats ? Math.max(1, ...stats.signups_by_day.map((d) => d.signups)) : 1;

  return (
    <div className="space-y-8">
      <div className="card-highlight p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-300">MOBA PRO PLAYERS</p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">{isAr ? 'المستخدمين' : 'Users'}</h1>
        <p className="mt-1 text-sm text-purple-100/90">
          {isAr
            ? 'دوّر على أي لاعب برقمه أو اسمه أو إيميله، وافتح ملفه: رصيده، وهداياه، وسجله، والإيقاف.'
            : 'Find any player by number, name or email and open their file: balance, gifts, history and suspension.'}
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? 'اللاعب ده مش موجود أو الرابط غلط.' : 'That player does not exist or the link is wrong.'}
        </div>
      ) : null}

      {stats ? (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatKpiCard title={isAr ? 'كل المستخدمين' : 'All users'} value={fmt(stats.total_users)} accent="purple" />
            <StatKpiCard
              title={isAr ? 'جداد النهارده' : 'New today'}
              value={fmt(stats.new_today)}
              hint={isAr ? `${fmt(stats.new_7d)} في 7 أيام · ${fmt(stats.new_30d)} في 30 يوم` : `${fmt(stats.new_7d)} in 7d · ${fmt(stats.new_30d)} in 30d`}
              accent="green"
            />
            <StatKpiCard title={isAr ? 'نشطين (7 أيام، مسجلين)' : 'Active signed-in (7d)'} value={fmt(stats.active_7d)} accent="gold" />
            <StatKpiCard title={isAr ? 'موقوفين' : 'Suspended'} value={fmt(stats.suspended)} accent="red" />
            <StatKpiCard title={isAr ? 'موثّقين' : 'Verified'} value={fmt(stats.verified)} accent="purple" />
            <StatKpiCard title={isAr ? 'Coins في المحافظ' : 'Coins in wallets'} value={fmt(stats.coins_in_wallets)} accent="gold" />
            <StatKpiCard title={isAr ? 'Coins هدايا (30 يوم)' : 'Coins gifted (30d)'} value={fmt(stats.coins_gifted_30d)} accent="gold" />
            <StatKpiCard
              title={isAr ? 'تسجيلات البطولات' : 'Tournament entries'}
              value={fmt(stats.tournament_registrations)}
              hint={isAr ? `${fmt(stats.cosmetics_owned)} كوزمتكس متملّكة` : `${fmt(stats.cosmetics_owned)} cosmetics owned`}
              accent="green"
            />
          </section>

          <section className="card p-6">
            <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'التسجيلات آخر 14 يوم' : 'Sign-ups, last 14 days'}</h2>
            <ul className="mt-4 space-y-1.5">
              {stats.signups_by_day.map((d) => (
                <li key={d.day} className="flex items-center gap-3 text-xs">
                  <span className="ltr-term w-20 shrink-0 text-muted">{d.day.slice(5)}</span>
                  <span className="h-2 rounded-full bg-primary/70" style={{ width: `${Math.max(2, (d.signups / maxSignups) * 100)}%` }} />
                  <span className="ltr-term font-bold text-ink">{d.signups}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <div className="card p-4 text-sm text-muted">{isAr ? 'الإحصائيات مش متاحة دلوقتي.' : 'Statistics are unavailable right now.'}</div>
      )}

      <section className="card p-6">
        <form method="get" action="/users" className="flex flex-col gap-3 md:flex-row">
          <input
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder={isAr ? 'رقم اللاعب، الاسم، الإيميل أو الـ ID' : 'Player number, name, email or ID'}
            className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
          />
          {filter !== 'all' ? <input type="hidden" name="filter" value={filter} /> : null}
          <button type="submit" className="btn-esports shrink-0">
            {isAr ? 'بحث' : 'Search'}
          </button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          {USER_FILTERS.map((f) => (
            <Link
              key={f}
              href={href(q, f, 1)}
              aria-current={f === filter ? 'page' : undefined}
              className={`rounded-full border px-3 py-1 text-xs font-bold ${f === filter ? 'border-primary/60 bg-primary/20 text-ink' : 'border-line text-muted hover:text-ink'}`}
            >
              {isAr ? FILTER_LABELS[f].ar : FILTER_LABELS[f].en}
            </Link>
          ))}
        </div>

        <p className="mt-4 text-xs text-muted">{isAr ? `${fmt(total)} نتيجة` : `${fmt(total)} results`}</p>

        {rows.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
            {q || filter !== 'all'
              ? isAr
                ? 'مفيش لاعبين بالبحث أو الفلتر ده.'
                : 'No players match this search or filter.'
              : isAr
                ? 'لسه مفيش لاعبين مسجلين.'
                : 'No players have signed up yet.'}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-start text-xs text-muted">
                  <th className="p-2 text-start">#</th>
                  <th className="p-2 text-start">{isAr ? 'اللاعب' : 'Player'}</th>
                  <th className="p-2 text-start">{isAr ? 'المستوى' : 'Level'}</th>
                  <th className="p-2 text-start">Coins</th>
                  <th className="p-2 text-start">{isAr ? 'سجّل في' : 'Joined'}</th>
                  <th className="p-2 text-start">{isAr ? 'آخر دخول' : 'Last sign-in'}</th>
                  <th className="p-2 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.user_id} className="border-t border-line">
                    <td className="ltr-term p-2 font-bold text-amber-300">{r.player_number}</td>
                    <td className="p-2">
                      <Link href={`/users/${r.user_id}`} className="font-bold text-ink hover:underline">
                        {r.display_name}
                      </Link>
                      <div className="ltr-term text-xs text-faint">{r.email ?? '—'}</div>
                    </td>
                    <td className="ltr-term p-2">{r.level}</td>
                    <td className="ltr-term p-2">{fmt(r.coins)}</td>
                    <td className="p-2 text-xs text-muted">{dateText(r.created_at, isAr)}</td>
                    <td className="p-2 text-xs text-muted">{dateText(r.last_sign_in_at, isAr)}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        {r.suspended ? <StatusPill tone="live">{isAr ? 'موقوف' : 'Suspended'}</StatusPill> : null}
                        {r.is_admin ? <StatusPill tone="gold">Admin</StatusPill> : null}
                        {r.is_verified ? <StatusPill tone="win">{isAr ? 'موثّق' : 'Verified'}</StatusPill> : null}
                        {!r.suspended && !r.is_admin && !r.is_verified ? <StatusPill tone="muted">{isAr ? 'عادي' : 'Player'}</StatusPill> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 ? (
          <nav className="mt-4 flex items-center justify-between text-sm" aria-label={isAr ? 'الصفحات' : 'Pages'}>
            {page > 1 ? (
              <Link href={href(q, filter, page - 1)} className="font-bold text-violet-300">
                {isAr ? 'السابق' : 'Previous'}
              </Link>
            ) : (
              <span />
            )}
            <span className="text-muted">{isAr ? `صفحة ${page} من ${pages}` : `Page ${page} of ${pages}`}</span>
            {page < pages ? (
              <Link href={href(q, filter, page + 1)} className="font-bold text-violet-300">
                {isAr ? 'التالي' : 'Next'}
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </section>
    </div>
  );
}
