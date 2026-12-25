import { randomUUID } from 'node:crypto';

import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import {
  adjustWalletAction,
  awardAchievementAction,
  grantCosmeticAction,
  grantProAction,
  revokeCosmeticAction,
  setPostingMuteAction,
  setSuspensionAction,
  updateProfileAction,
} from '@/features/users/actions';
import { isUuid, SUSPENSION_MAX_DAYS, WALLET_ADJUST_MAX } from '@/features/users/domain/users';
import { getPostingMute, loadGiftCatalogs, loadUserFile } from '@/features/users/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const INPUT = 'w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink';
const LABEL = 'mb-1 block text-xs font-semibold text-muted';

const NOTICES: Record<string, { ar: string; en: string }> = {
  wallet_added: { ar: 'اتضاف الرصيد للاعب.', en: 'Balance added.' },
  wallet_deducted: { ar: 'اتخصم الرصيد.', en: 'Balance deducted.' },
  cosmetic_granted: { ar: 'اتبعت الكوزمتك للاعب ببلاش.', en: 'Cosmetic granted for free.' },
  already_owned: { ar: 'اللاعب عنده الكوزمتك ده أصلاً، محصلش تغيير.', en: 'The player already owns it; nothing changed.' },
  cosmetic_revoked: { ar: 'اتسحب الكوزمتك.', en: 'Cosmetic revoked.' },
  nothing_changed: { ar: 'محصلش تغيير.', en: 'Nothing changed.' },
  achievement_awarded: { ar: 'اتمنح الإنجاز ومكافأته.', en: 'Achievement and its reward awarded.' },
  already_earned: { ar: 'اللاعب واخد الإنجاز ده قبل كده، متدفعش تاني.', en: 'Already earned; not paid again.' },
  profile_updated: { ar: 'اتعدلت بيانات اللاعب.', en: 'Profile updated.' },
  suspended: { ar: 'الحساب اتوقف.', en: 'Account suspended.' },
  pro_granted: { ar: 'اتفتح البرو للاعب.', en: 'Pro granted.' },
  pro_removed: { ar: 'اتشال البرو الممنوح.', en: 'Granted Pro removed.' },
  muted: { ar: 'اتوقف النشر للاعب واتبعتله السبب.', en: 'Posting paused; the player was told why.' },
  mute_removed: { ar: 'رجع النشر للاعب.', en: 'Posting is allowed again.' },
  unsuspended: { ar: 'اتشال الإيقاف.', en: 'Suspension lifted.' },
};

const ERRORS: Record<string, { ar: string; en: string }> = {
  bad_reason: { ar: 'اكتب سبب واضح (من 3 لـ 200 حرف). بيتسجل في السجل.', en: 'Enter a reason (3–200 characters). It is logged.' },
  bad_amount: { ar: `اكتب رقم صحيح موجب في الكوينز أو الـ XP (لحد ${WALLET_ADJUST_MAX}).`, en: `Enter a whole positive number of Coins or XP (up to ${WALLET_ADJUST_MAX}).` },
  bad_name: { ar: 'الاسم من 2 لـ 32 حرف.', en: 'Name must be 2–32 characters.' },
  bad_country: { ar: 'كود الدولة حرفين إنجليزي (EG، SA…).', en: 'Country is a 2-letter code (EG, SA…).' },
  bad_days: { ar: `عدد الأيام من 1 لـ ${SUSPENSION_MAX_DAYS} (أو فاضي = لحد ما تشيله).`, en: `Days 1–${SUSPENSION_MAX_DAYS} (or empty = until lifted).` },
  bad_hours: { ar: 'الساعات من 0 لـ 2160 (0 = رجّع النشر).', en: 'Hours: 0–2160 (0 allows posting again).' },
  bad_pro_days: { ar: 'أيام البرو من 0 لـ 366 (0 = شيل الممنوح).', en: 'Pro days: 0–366 (0 removes the grant).' },
  bad_item: { ar: 'اختار عنصر من القايمة.', en: 'Pick an item from the list.' },
  admin_target: { ar: 'مينفعش توقف حساب أدمن.', en: 'Admin accounts cannot be suspended.' },
  paid_item: { ar: 'ده متشتري بجوجل بلاي؛ بيتسحب بس بـ Refund من جوجل.', en: 'Bought through Google Play; only a Play refund reverses it.' },
  insufficient: { ar: 'رصيد اللاعب مش كفاية للخصم ده.', en: 'The player does not have enough balance for this deduction.' },
  not_found: { ar: 'مش موجود.', en: 'Not found.' },
  forbidden: { ar: 'العمليات دي للـ Super Admin بس.', en: 'Only a super admin can do this.' },
  invalid: { ar: 'البيانات مش صحيحة، حدّث الصفحة وجرّب تاني.', en: 'Invalid data; reload and try again.' },
  network: { ar: 'مشكلة في الاتصال، جرّب تاني.', en: 'Network problem; try again.' },
};

const SOURCE_LABEL: Record<string, { ar: string; en: string }> = {
  grant: { ar: 'هدية أدمن', en: 'Admin gift' },
  reward: { ar: 'مكافأة', en: 'Reward' },
  coins_purchase: { ar: 'بالكوينز', en: 'Coins' },
  store_purchase: { ar: 'جوجل بلاي', en: 'Google Play' },
};

const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n);
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

function when(iso: string | null, isAr: boolean): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(new Date(iso));
}

function historyText(op: unknown, isAr: boolean): string {
  const map: Record<string, { ar: string; en: string }> = {
    adjust_wallet: { ar: 'تعديل رصيد', en: 'Balance change' },
    grant_cosmetic: { ar: 'هدية كوزمتك', en: 'Cosmetic gift' },
    revoke_cosmetic: { ar: 'سحب كوزمتك', en: 'Cosmetic revoked' },
    award_achievement: { ar: 'منح إنجاز', en: 'Achievement awarded' },
    edit_profile: { ar: 'تعديل البيانات', en: 'Profile edit' },
    suspend: { ar: 'إيقاف', en: 'Suspended' },
    unsuspend: { ar: 'شيل الإيقاف', en: 'Unsuspended' },
  };
  const entry = typeof op === 'string' ? map[op] : undefined;
  return entry ? (isAr ? entry.ar : entry.en) : isAr ? 'تعديل' : 'Change';
}

function Reason({ isAr }: { isAr: boolean }) {
  return (
    <div>
      <label className={LABEL}>{isAr ? 'السبب (بيتسجل)' : 'Reason (logged)'}</label>
      <input name="reason" required minLength={3} maxLength={200} className={INPUT} />
    </div>
  );
}

function Notify({ isAr, defaultChecked = true }: { isAr: boolean; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      <input type="checkbox" name="notify" defaultChecked={defaultChecked} />
      {isAr ? 'ابعت إشعار للاعب' : 'Notify the player'}
    </label>
  );
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UserFilePage({ params, searchParams }: Props) {
  const session = await requireAdmin();
  const canManage = session.role === 'super_admin';
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const sp = await searchParams;
  const notice = typeof sp.notice === 'string' ? sp.notice : null;
  const error = typeof sp.error === 'string' ? sp.error : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const [fileRes, catalogRes, mute] = await Promise.all([loadUserFile(db, id), canManage ? loadGiftCatalogs(db) : Promise.resolve(null), getPostingMute(db, id)]);
  if (!fileRes.ok) {
    if (fileRes.error === 'not_found') notFound();
    return (
      <div role="alert" className="card p-6 text-sm text-danger">
        {isAr ? `مقدرناش نحمّل ملف اللاعب (${fileRes.error}).` : `Could not load the player file (${fileRes.error}).`}
      </div>
    );
  }
  const f = fileRes.data;
  const p = f.profile;
  const catalogs = catalogRes && catalogRes.ok ? catalogRes.data : null;
  const ownedIds = new Set(f.cosmetics.map((c) => c.id));
  const earnedIds = new Set(f.achievements.map((a) => a.id));
  const walletKey = randomUUID();

  return (
    <div className="space-y-8">
      <Link href="/users" className="text-sm font-bold text-violet-300">
        {isAr ? '→ كل المستخدمين' : '← All users'}
      </Link>

      <div className="card-highlight p-6">
        <p className="ltr-term text-xs font-bold uppercase tracking-wider text-amber-300">#{p.player_number}</p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">{p.display_name}</h1>
        <p className="ltr-term mt-1 text-sm text-purple-100/90">
          {p.email ?? '—'} · {p.country_code} · {p.preferred_locale.toUpperCase()}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {p.suspended ? (
            <StatusPill tone="live">
              {isAr ? 'موقوف' : 'Suspended'}
              {p.suspended_until ? ` · ${isAr ? 'لحد' : 'until'} ${when(p.suspended_until, isAr)}` : ''}
            </StatusPill>
          ) : (
            <StatusPill tone="win">{isAr ? 'نشط' : 'Active'}</StatusPill>
          )}
          {p.admin_role ? <StatusPill tone="gold">{p.admin_role}</StatusPill> : null}
          {f.game_accounts.some((g) => g.is_verified) ? <StatusPill tone="purple">{isAr ? 'موثّق' : 'Verified'}</StatusPill> : null}
        </div>
        {p.suspended && p.suspension_reason ? (
          <p className="mt-2 text-sm text-danger">
            {isAr ? 'السبب: ' : 'Reason: '}
            {p.suspension_reason}
          </p>
        ) : null}
        <p className="mt-2 text-xs text-purple-100/70">
          {isAr ? 'سجّل' : 'Joined'} {when(p.created_at, isAr)} · {isAr ? 'آخر دخول' : 'Last sign-in'} {when(p.last_sign_in_at, isAr)}
        </p>
      </div>

      {notice && NOTICES[notice] ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? NOTICES[notice].ar : NOTICES[notice].en}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {ERRORS[error] ? (isAr ? ERRORS[error].ar : ERRORS[error].en) : isAr ? 'حصلت مشكلة، جرّب تاني.' : 'Something went wrong; try again.'}
        </div>
      ) : null}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatKpiCard title="Coins" value={fmt(f.wallet.coins)} accent="gold" />
        <StatKpiCard title="XP" value={fmt(f.wallet.xp)} hint={`${isAr ? 'المستوى' : 'Level'} ${f.wallet.level}`} accent="purple" />
        <StatKpiCard
          title={isAr ? 'المتابعين' : 'Followers'}
          value={fmt(f.counts.followers)}
          hint={isAr ? `بيتابع ${fmt(f.counts.following)}` : `Following ${fmt(f.counts.following)}`}
          accent="green"
        />
        <StatKpiCard
          title={isAr ? 'البطولات' : 'Tournaments'}
          value={fmt(f.counts.tournaments)}
          hint={isAr ? `${f.counts.builds} بيلد · ${f.counts.support_tickets} تذكرة دعم · سلسلة ${f.streak?.current ?? 0}` : `${f.counts.builds} builds · ${f.counts.support_tickets} tickets · streak ${f.streak?.current ?? 0}`}
          accent="purple"
        />
      </section>

      {!canManage ? (
        <div className="card p-4 text-sm text-muted">
          {isAr ? 'انت بتشوف الملف بس. الهدايا والتعديل والإيقاف للـ Super Admin.' : 'View only. Gifts, edits and suspensions are for super admins.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="card p-6">
            <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'إضافة أو خصم Coins / XP' : 'Add or deduct Coins / XP'}</h2>
            <p className="mt-1 text-xs text-muted">
              {isAr
                ? 'هدية من الإدارة أو تصحيح. بتتسجل كـ "تعديل أدمن" ومش بتتحسب بيع؛ الكوينز لسه ما بتتباعش.'
                : 'An admin gift or correction, recorded as "admin adjustment". Coins are still never sold.'}
            </p>
            <form action={adjustWalletAction} className="mt-4 space-y-3">
              <input type="hidden" name="user_id" value={p.id} />
              <input type="hidden" name="idempotency_key" value={walletKey} />
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" name="direction" value="add" defaultChecked /> {isAr ? 'إضافة' : 'Add'}
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="direction" value="deduct" /> {isAr ? 'خصم' : 'Deduct'}
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL}>Coins</label>
                  <input name="coins" type="number" min={0} max={WALLET_ADJUST_MAX} defaultValue={0} className={INPUT} />
                </div>
                <div>
                  <label className={LABEL}>XP</label>
                  <input name="xp" type="number" min={0} max={WALLET_ADJUST_MAX} defaultValue={0} className={INPUT} />
                </div>
              </div>
              <Reason isAr={isAr} />
              <Notify isAr={isAr} />
              <button type="submit" className="btn-esports">
                {isAr ? 'تنفيذ' : 'Apply'}
              </button>
            </form>
          </section>

          <section className="card p-6">
            <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'هدية كوزمتك ببلاش' : 'Free cosmetic'}</h2>
            <p className="mt-1 text-xs text-muted">{isAr ? 'أي إطار أو كارت أو عنصر، حتى اللي بفلوس في المتجر.' : 'Any frame, card or item — even store items.'}</p>
            {catalogs && catalogs.cosmetics.some((c) => !ownedIds.has(c.id)) ? (
              <form action={grantCosmeticAction} className="mt-4 space-y-3">
                <input type="hidden" name="user_id" value={p.id} />
                <div>
                  <label className={LABEL}>{isAr ? 'العنصر' : 'Item'}</label>
                  <select name="cosmetic_id" required className={INPUT}>
                    {catalogs.cosmetics
                      .filter((c) => !ownedIds.has(c.id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label} — {c.hint}
                        </option>
                      ))}
                  </select>
                </div>
                <Reason isAr={isAr} />
                <Notify isAr={isAr} />
                <button type="submit" className="btn-esports">
                  {isAr ? 'ابعت الهدية' : 'Send gift'}
                </button>
              </form>
            ) : (
              <p className="mt-4 text-sm text-muted">{isAr ? 'اللاعب عنده كل الكوزمتكس المتاحة.' : 'The player owns every available cosmetic.'}</p>
            )}
          </section>

          <section className="card p-6">
            <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'منح إنجاز' : 'Award an achievement'}</h2>
            <p className="mt-1 text-xs text-muted">{isAr ? 'بيدفع مكافأة الإنجاز مرة واحدة بس.' : 'Pays the achievement reward once only.'}</p>
            {catalogs && catalogs.achievements.some((a) => !earnedIds.has(a.id)) ? (
              <form action={awardAchievementAction} className="mt-4 space-y-3">
                <input type="hidden" name="user_id" value={p.id} />
                <div>
                  <label className={LABEL}>{isAr ? 'الإنجاز' : 'Achievement'}</label>
                  <select name="achievement_id" required className={INPUT}>
                    {catalogs.achievements
                      .filter((a) => !earnedIds.has(a.id))
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} — {a.hint}
                        </option>
                      ))}
                  </select>
                </div>
                <Reason isAr={isAr} />
                <Notify isAr={isAr} />
                <button type="submit" className="btn-esports">
                  {isAr ? 'امنح' : 'Award'}
                </button>
              </form>
            ) : (
              <p className="mt-4 text-sm text-muted">{isAr ? 'اللاعب واخد كل الإنجازات المفعّلة.' : 'The player has every active achievement.'}</p>
            )}
          </section>

          <section className="card p-6">
            <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'تعديل بيانات اللاعب' : 'Edit player details'}</h2>
            <form action={updateProfileAction} className="mt-4 space-y-3">
              <input type="hidden" name="user_id" value={p.id} />
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className={LABEL}>{isAr ? 'الاسم' : 'Display name'}</label>
                  <input name="display_name" required minLength={2} maxLength={32} defaultValue={p.display_name} className={INPUT} />
                </div>
                <div>
                  <label className={LABEL}>{isAr ? 'الدولة' : 'Country'}</label>
                  <input name="country_code" required maxLength={2} defaultValue={p.country_code} className={`ltr-term ${INPUT}`} />
                </div>
              </div>
              {p.avatar_url ? (
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input type="checkbox" name="clear_avatar" />
                  {isAr ? 'امسح الصورة الشخصية' : 'Remove the avatar'}
                </label>
              ) : null}
              <Reason isAr={isAr} />
              <button type="submit" className="btn-esports">
                {isAr ? 'حفظ' : 'Save'}
              </button>
            </form>
          </section>

          <section className="card p-6 xl:col-span-2">
            <h2 className="font-display text-lg font-bold text-ink">{p.suspended ? (isAr ? 'شيل الإيقاف' : 'Lift suspension') : isAr ? 'إيقاف الحساب' : 'Suspend account'}</h2>
            <p className="mt-1 text-xs text-muted">
              {isAr
                ? 'الموقوف يقدر يفتح التطبيق ويكلم الدعم بس، ومش هيقدر يكسب أو يشتري أو يتابع أو يسجل في بطولات أو LFG.'
                : 'A suspended player can open the app and contact Support only: no earning, buying, following, tournaments or LFG.'}
            </p>
            {p.admin_role ? (
              <p className="mt-4 text-sm text-muted">{isAr ? 'ده حساب أدمن، مينفعش يتوقف.' : 'This is an admin account; it cannot be suspended.'}</p>
            ) : (
              <form action={setSuspensionAction} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                <input type="hidden" name="user_id" value={p.id} />
                <input type="hidden" name="suspend" value={p.suspended ? 'false' : 'true'} />
                {!p.suspended ? (
                  <div>
                    <label className={LABEL}>{isAr ? 'كام يوم؟ (فاضي = لحد ما تشيله)' : 'Days (empty = until lifted)'}</label>
                    <input name="days" type="number" min={1} max={SUSPENSION_MAX_DAYS} className={INPUT} />
                  </div>
                ) : null}
                <Reason isAr={isAr} />
                <div className="flex items-end gap-4">
                  <Notify isAr={isAr} />
                  <button type="submit" className={p.suspended ? 'btn-esports' : 'rounded-xl border border-danger/50 bg-danger/20 px-4 py-2 text-sm font-bold text-danger'}>
                    {p.suspended ? (isAr ? 'شيل الإيقاف' : 'Lift') : isAr ? 'أوقف الحساب' : 'Suspend'}
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="card p-6">
            <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'وقف النشر بس' : 'Pause posting only'}</h2>
            <p className="mt-1 text-sm text-muted">
              {isAr ? 'أخف من الإيقاف: مش هيقدر ينشر LFG أو يعمل فريق أو يغيّر اسمه والنبذة، وباقي التطبيق شغال. بيوصله السبب.' : 'Milder than a suspension: no LFG posts, new teams or profile text; everything else works. The player is told why.'}
            </p>
            {mute ? (
              <p className="mt-3 text-sm font-semibold text-gold">
                {isAr ? 'متوقف لحد ' : 'Paused until '}{when(mute.muted_until, isAr)} · {mute.reason}
              </p>
            ) : null}
            <form action={setPostingMuteAction} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input type="hidden" name="user_id" value={p.id} />
              <div>
                <label className={LABEL}>{isAr ? 'عدد الساعات (0 = رجّع النشر)' : 'Hours (0 = allow again)'}</label>
                <input name="hours" type="number" min={0} max={2160} required className={INPUT} />
              </div>
              <Reason isAr={isAr} />
              <div className="flex items-end">
                <button type="submit" className="btn-esports">{isAr ? 'حفظ' : 'Save'}</button>
              </div>
            </form>
          </section>

          <section className="card p-6">
            <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'برو الأكاديمية' : 'Academy Pro'}</h2>
            <p className="mt-1 text-sm text-muted">{isAr ? 'بيفتح الدروس المتقدمة وخطط الأدوار. الأيام بتتضاف على اللي عنده، و0 بيشيل الممنوح.' : 'Opens the advanced lessons and role plans. Days add up; 0 removes the grant.'}</p>
            <form action={grantProAction} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <input type="hidden" name="user_id" value={p.id} />
              <div>
                <label className={LABEL}>{isAr ? 'عدد الأيام' : 'Days'}</label>
                <input name="days" type="number" min={0} max={366} required className={INPUT} />
              </div>
              <Reason isAr={isAr} />
              <div className="flex items-end">
                <button type="submit" className="btn-esports">{isAr ? 'احفظ البرو' : 'Save Pro'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'الكوزمتكس اللي عنده' : 'Owned cosmetics'}</h2>
        {f.cosmetics.length === 0 ? (
          <p className="mt-3 text-sm text-muted">{isAr ? 'معندوش كوزمتكس لسه.' : 'No cosmetics yet.'}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {f.cosmetics.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-bold text-ink">
                    {isAr ? c.name_ar : c.name_en} {c.is_equipped ? <StatusPill tone="win">{isAr ? 'لابسه' : 'Equipped'}</StatusPill> : null}
                  </p>
                  <p className="ltr-term text-xs text-faint">
                    {c.type} · {c.rarity} · {isAr ? SOURCE_LABEL[c.source]?.ar ?? c.source : SOURCE_LABEL[c.source]?.en ?? c.source} · {when(c.acquired_at, isAr)}
                  </p>
                </div>
                {canManage && c.source !== 'store_purchase' ? (
                  <form action={revokeCosmeticAction} className="flex items-center gap-2">
                    <input type="hidden" name="user_id" value={p.id} />
                    <input type="hidden" name="cosmetic_id" value={c.id} />
                    <input name="reason" required minLength={3} maxLength={200} placeholder={isAr ? 'سبب السحب' : 'Reason'} className="rounded-lg border border-line bg-surface-deep px-2 py-1 text-xs text-ink" />
                    <button type="submit" className="text-xs font-bold text-danger">
                      {isAr ? 'اسحب' : 'Revoke'}
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'حركة الرصيد (آخر 40)' : 'Balance history (last 40)'}</h2>
          {f.transactions.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{isAr ? 'مفيش حركات.' : 'No transactions.'}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {f.transactions.map((t) => (
                <li key={t.id} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="ltr-term text-xs font-bold text-muted">
                      {t.kind}
                      {t.by_admin ? ' · admin' : ''}
                    </p>
                    <p className="truncate text-xs text-faint">{t.note ?? '—'}</p>
                    <p className="text-xs text-faint">{when(t.created_at, isAr)}</p>
                  </div>
                  <div className="ltr-term shrink-0 text-end text-xs">
                    {t.coins_delta !== 0 ? <p className={t.coins_delta > 0 ? 'text-success' : 'text-danger'}>{signed(t.coins_delta)} Coins</p> : null}
                    {t.xp_delta !== 0 ? <p className={t.xp_delta > 0 ? 'text-success' : 'text-danger'}>{signed(t.xp_delta)} XP</p> : null}
                    <p className="text-faint">= {fmt(t.coins_balance_after)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'سجل الإدارة على الحساب' : 'Admin history on this account'}</h2>
          {f.history.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{isAr ? 'محدش من الإدارة عدّل حاجة.' : 'No admin changes yet.'}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {f.history.map((h) => (
                <li key={h.id} className="py-2">
                  <p className="font-bold text-ink">{historyText(h.new_data?.op, isAr)}</p>
                  <p className="text-xs text-faint">
                    {typeof h.new_data?.reason === 'string' ? h.new_data.reason : ''} · {h.actor_name ?? (isAr ? 'النظام' : 'System')} · {when(h.created_at, isAr)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'الإنجازات' : 'Achievements'}</h2>
          {f.achievements.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{isAr ? 'لسه مكسبش إنجازات.' : 'No achievements yet.'}</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {f.achievements.map((a) => (
                <li key={a.id} className="flex justify-between gap-3">
                  <span className="text-ink">{isAr ? a.title.ar : a.title.en}</span>
                  <span className="text-xs text-faint">
                    {a.source_ref?.startsWith('admin:') ? (isAr ? 'من الإدارة · ' : 'by admin · ') : ''}
                    {when(a.earned_at, isAr)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'حسابات اللعبة' : 'Game accounts'}</h2>
          {f.game_accounts.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{isAr ? 'مربطش حساب لعبة.' : 'No game account linked.'}</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {f.game_accounts.map((g) => (
                <li key={`${g.mlbb_user_id}-${g.server_id}`} className="ltr-term flex justify-between gap-3">
                  <span className="text-ink">
                    {g.in_game_name ?? '—'} · {g.mlbb_user_id} ({g.server_id})
                  </span>
                  <span className="text-xs">{g.is_verified ? <StatusPill tone="win">Verified</StatusPill> : <StatusPill tone="muted">—</StatusPill>}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
