import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import {
  createTournamentAction,
  addRefereeAction,
  finalizeStaleReportsAction,
  generateGroupsAction,
  generatePlayoffsAction,
  setMatchTimeAction,
  removeRefereeAction,
  generateBracketAction,
  resolveMatchAction,
  updateTournamentStatusAction,
} from '@/features/tournaments/actions';
import { eventDetails, eventKindLabel, eventRoleLabel } from '@/features/tournaments/domain/history';
import { RewardsPanel } from '@/features/tournaments/RewardsPanel';
import { loadTournamentsDashboard, participantLabels, type TournamentsDashboardData } from '@/features/tournaments/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function TournamentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { role } = await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const notice = typeof sp.notice === 'string' ? sp.notice : null;
  const error = typeof sp.error === 'string' ? sp.error : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const loaded = await loadTournamentsDashboard(db);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? `تعذر تحميل بيانات البطولات: ${loaded.error}` : `Failed to load tournaments: ${loaded.error}`}
      </div>
    );
  }

  const dashboard: TournamentsDashboardData = loaded.data;
  const { tournaments, refereesByTournament, registrationCounts, matches, disputesByMatch, evidenceUrls, events } = dashboard;
  const formatEventTime = (iso: string) => new Date(iso).toLocaleString(isAr ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' });
  const tournamentById = new Map(tournaments.map((t) => [t.id, t]));
  const labels = await participantLabels(db, [...new Set(matches.flatMap((m) => [m.participant_a, m.participant_b]).filter((x): x is string => Boolean(x)))]);
  const openRegCount = tournaments.filter((t) => t.status === 'registration').length;
  const inProgressCount = tournaments.filter((t) => t.status === 'in_progress').length;
  const disputedCount = matches.filter((m) => m.status === 'disputed').length;
  const totalRegs = [...registrationCounts.values()].reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      <div className="card-highlight flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">MOBA PRO ESPORTS</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            {isAr ? 'إدارة البطولات والنزاعات' : 'Tournaments & Match Disputes'}
          </h1>
          <p className="mt-1 text-sm text-purple-100/90">
            {isAr
              ? 'إنشاء البطولات الرسمية، توليد جداول المواجهات (Brackets)، وحسم نتائج المباريات المتنازع عليها.'
              : 'Create official tournaments, generate single-elimination brackets, and resolve disputed matches.'}
          </p>
        </div>
        <form action={finalizeStaleReportsAction}>
          <button type="submit" className="btn-gold">
            {isAr ? 'اعتماد النتائج المعلقة (+24 ساعة)' : 'Auto-Finalize Stale Results (+24h)'}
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

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatKpiCard
          title={isAr ? 'بطولات مفتوحة للتسجيل' : 'Open Registration'}
          value={openRegCount}
          accent="gold"
        />
        <StatKpiCard
          title={isAr ? 'بطولات جارية حالياً' : 'Live Tournaments'}
          value={inProgressCount}
          accent="purple"
        />
        <StatKpiCard
          title={isAr ? 'إجمالي المشاركين المسجلين' : 'Registered Entries'}
          value={totalRegs}
          accent="green"
        />
        <StatKpiCard
          title={isAr ? 'نزاعات مفتوحة تحتاج حسم' : 'Open Match Disputes'}
          value={disputedCount}
          accent={disputedCount > 0 ? 'red' : 'purple'}
        />
      </section>

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? '+ إنشاء بطولة جديدة' : '+ Create New Tournament'}
        </h2>
        <form action={createTournamentAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Slug (English ID)</label>
            <input
              name="slug"
              required
              placeholder="moba-pro-cup-1"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'اسم البطولة (عربي)' : 'Title (Arabic)'}
            </label>
            <input
              name="title_ar"
              required
              placeholder="بطولة موبا برو الأسبوعية"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'اسم البطولة (إنجليزي)' : 'Title (English)'}
            </label>
            <input
              name="title_en"
              required
              placeholder="MOBA PRO Weekly Cup"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'نظام الفريق' : 'Team Format'}
            </label>
            <select
              name="team_size"
              defaultValue="5"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            >
              <option value="5">{isAr ? 'فرق كاملة (5v5)' : '5v5 Teams'}</option>
              <option value="1">{isAr ? 'فردي (1v1 Solo)' : '1v1 Solo'}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'الحد الأقصى للمشاركين' : 'Max Participants'}
            </label>
            <input
              name="max_participants"
              type="number"
              min={2}
              max={256}
              defaultValue={16}
              required
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'النظام' : 'Format'}</label>
            <select name="format" defaultValue="groups_playoffs" className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink">
              <option value="groups_playoffs">{isAr ? 'مجموعات ثم أدوار إقصائية (البطولة الكبرى)' : 'Groups then playoffs (Grand Championship)'}</option>
              <option value="single_elimination">{isAr ? 'خروج المغلوب مباشرة' : 'Single elimination'}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'عدد المجموعات' : 'Groups'}</label>
            <input name="group_count" type="number" min={1} max={8} defaultValue={2} className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'المتأهلين من كل مجموعة' : 'Advance per group'}</label>
            <input name="advance_per_group" type="number" min={1} max={4} defaultValue={2} className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Best Of</label>
            <select
              name="best_of"
              defaultValue="3"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            >
              <option value="1">Best of 1 (BO1)</option>
              <option value="3">Best of 3 (BO3)</option>
              <option value="5">Best of 5 (BO5)</option>
              <option value="7">Best of 7 (BO7)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'فتح التسجيل' : 'Registration Opens'}
            </label>
            <input
              name="registration_opens_at"
              type="datetime-local"
              required
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'إغلاق التسجيل' : 'Registration Closes'}
            </label>
            <input
              name="registration_closes_at"
              type="datetime-local"
              required
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'موعد انطلاق البطولة' : 'Tournament Starts'}
            </label>
            <input
              name="starts_at"
              type="datetime-local"
              required
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'رسوم الاشتراك (جنيه مصري)' : 'Entry Fee (EGP)'}
            </label>
            <input
              name="entry_fee_egp"
              type="number"
              min={0}
              step="1"
              defaultValue={0}
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'الجائزة (عربي)' : 'Prize Pool (AR)'}
            </label>
            <input
              name="prize_ar"
              placeholder="2000 جنيه + إطارات Mythic"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'الجائزة (إنجليزي)' : 'Prize Pool (EN)'}
            </label>
            <input
              name="prize_en"
              placeholder="2000 EGP + Mythic Borders"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="btn-esports">
              {isAr ? 'نشر البطولة وفتح التسجيل' : 'Publish & Open Registration'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? 'البطولات الحالية والسابقة' : 'Active & Past Tournaments'}
        </h2>
        {tournaments.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'لا توجد بطولات مسجلة بعد.' : 'No tournaments created yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {tournaments.map((t) => {
              const count = registrationCounts.get(t.id) ?? 0;
              const title = isAr ? t.title.ar : t.title.en;
              return (
                <div key={t.id} className={t.status === 'in_progress' ? 'card-gold p-5' : 'card-plain p-5'}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">{title}</h3>
                      <p className="ltr-term text-xs text-faint">
                        {t.slug} • {t.team_size === 5 ? '5v5' : '1v1'} • BO{t.best_of}{t.format === 'groups_playoffs' ? ` • ${t.group_count}G/${t.advance_per_group}↑` : ''}
                      </p>
                    </div>
                    <StatusPill
                      tone={
                        t.status === 'in_progress'
                          ? 'live'
                          : t.status === 'registration'
                            ? 'gold'
                            : t.status === 'completed'
                              ? 'win'
                              : 'muted'
                      }
                    >
                      {t.status}
                    </StatusPill>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
                    <span>
                      {isAr ? 'المسجلون:' : 'Participants:'}{' '}
                      <strong className="text-ink">
                        {count} / {t.max_participants}
                      </strong>
                    </span>
                    <span>
                      {isAr ? 'الرسوم:' : 'Fee:'}{' '}
                      <strong className="text-gold-hi">
                        {Number(t.entry_fee_egp) > 0 ? `${t.entry_fee_egp} EGP` : isAr ? 'مجاني' : 'Free'}
                      </strong>
                    </span>
                  </div>

                  <RewardsPanel t={t} isAr={isAr} canPay={role === 'super_admin'} />
                  {t.status === 'registration' || t.status === 'in_progress' ? (
                    <div className="mt-4 space-y-2 text-xs">
                      <p className="font-bold text-ink">{isAr ? 'الحكّام' : 'Referees'}</p>
                      <div className="flex flex-wrap gap-2">
                        {(refereesByTournament.get(t.id) ?? []).map((r) => (
                          <form key={r.user_id} action={removeRefereeAction} className="flex items-center gap-1 rounded-full border border-line px-2 py-1">
                            <input type="hidden" name="tournament_id" value={t.id} />
                            <input type="hidden" name="user_id" value={r.user_id} />
                            <span className="text-ink">{r.display_name}{r.player_number ? ` #${r.player_number}` : ''}</span>
                            <button type="submit" className="text-danger" aria-label={isAr ? 'إزالة' : 'Remove'}>×</button>
                          </form>
                        ))}
                        {(refereesByTournament.get(t.id) ?? []).length === 0 ? (
                          <span className="text-muted">{isAr ? 'لسه مفيش حكّام — الأدمن بيحكم.' : 'No referees yet — admins decide.'}</span>
                        ) : null}
                      </div>
                      <form action={addRefereeAction} className="flex gap-2">
                        <input type="hidden" name="tournament_id" value={t.id} />
                        <input
                          name="player_number"
                          inputMode="numeric"
                          required
                          placeholder={isAr ? 'رقم اللاعب مثلاً 2' : 'Player number e.g. 2'}
                          className="flex-1 rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                        />
                        <button type="submit" className="btn-esports text-xs">{isAr ? 'إضافة حَكَم' : 'Add referee'}</button>
                      </form>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {t.format === 'groups_playoffs' && t.status === 'registration' ? (
                      <form action={generateGroupsAction}>
                        <input type="hidden" name="id" value={t.id} />
                        <button type="submit" className="btn-esports text-xs">
                          {isAr ? 'اقفل التسجيل واعمل قرعة المجموعات' : 'Close registration & draw groups'}
                        </button>
                      </form>
                    ) : null}
                    {t.format === 'groups_playoffs' && t.status === 'in_progress' ? (
                      <form action={generatePlayoffsAction} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={t.id} />
                        <label className="flex items-center gap-1 text-xs text-muted">
                          <input type="checkbox" name="force" /> {isAr ? 'حتى لو فيه ماتشات مفتوحة' : 'even with open matches'}
                        </label>
                        <button type="submit" className="btn-gold text-xs">
                          {isAr ? 'اعمل الأدوار الإقصائية' : 'Generate playoffs'}
                        </button>
                      </form>
                    ) : null}
                    {t.format !== 'groups_playoffs' && t.status === 'registration' ? (
                      <form action={generateBracketAction}>
                        <input type="hidden" name="id" value={t.id} />
                        <button type="submit" className="btn-esports text-xs">
                          {isAr ? 'إغلاق التسجيل وتوليد الجدول (Bracket)' : 'Generate Bracket & Start'}
                        </button>
                      </form>
                    ) : null}
                    {t.status !== 'cancelled' && t.status !== 'completed' ? (
                      <form action={updateTournamentStatusAction}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="status" value="cancelled" />
                        <button
                          type="submit"
                          className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-bold text-danger hover:bg-danger/20"
                        >
                          {isAr ? 'إلغاء البطولة' : 'Cancel'}
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? 'طابور تحكيم المباريات والنزاعات' : 'Match Referee & Disputes Queue'}
        </h2>
        {matches.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'لا توجد مباريات معلقة أو نزاعات حالياً.' : 'No active matches or disputes right now.'}
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((m) => {
              const tour = tournamentById.get(m.tournament_id);
              const dispute = disputesByMatch.get(m.id);
              const matchShot = m.evidence_path ? evidenceUrls.get(m.evidence_path) : undefined;
              const disputeShot = dispute?.evidence_path ? evidenceUrls.get(dispute.evidence_path) : undefined;

              return (
                <div key={m.id} className={m.status === 'disputed' ? 'card-gold p-5' : 'card-plain p-5'}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-ink">
                        {tour ? (isAr ? tour.title.ar : tour.title.en) : m.tournament_id} — {m.stage === 'group' ? `${isAr ? 'مجموعة' : 'Group'} ${m.group_label} · R${m.round}` : `Playoff R${m.round} #${m.position + 1}`}
                      </p>
                      <p className="ltr-term text-xs text-muted">
                        A: {(m.participant_a && labels.get(m.participant_a)) ?? m.participant_a ?? 'TBD'} vs B: {(m.participant_b && labels.get(m.participant_b)) ?? m.participant_b ?? 'TBD'} (BO{tour?.best_of ?? 1}){m.scheduled_at ? ` · ${new Date(m.scheduled_at).toLocaleString(isAr ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'short', timeStyle: 'short' })}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {m.needs_referee ? (
                        <StatusPill tone="live">{isAr ? 'غياب الطرفين' : 'Double no-show'}</StatusPill>
                      ) : null}
                      <StatusPill tone={m.status === 'disputed' ? 'live' : m.status === 'awaiting_confirmation' ? 'gold' : 'purple'}>
                        {m.status}
                      </StatusPill>
                    </div>
                  </div>

                  {dispute ? (
                    <div className="mt-3 rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-ink">
                      <strong>{isAr ? 'سبب النزاع:' : 'Dispute reason:'}</strong> {dispute.reason}
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-3 text-xs">
                    {matchShot ? (
                      <a href={matchShot} target="_blank" rel="noreferrer" className="text-gold-hi underline">
                        {isAr ? 'عرض لقطة النتيجة المبلغة' : 'View Reported Screenshot'}
                      </a>
                    ) : null}
                    {disputeShot ? (
                      <a href={disputeShot} target="_blank" rel="noreferrer" className="text-danger underline">
                        {isAr ? 'عرض لقطة الاعتراض' : 'View Dispute Evidence'}
                      </a>
                    ) : null}
                  </div>

                  {m.participant_a && m.participant_b ? (
                    <form action={setMatchTimeAction} className="mt-3 flex flex-wrap items-center gap-2">
                      <input type="hidden" name="match_id" value={m.id} />
                      <input name="at" type="datetime-local" required className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink" />
                      <button type="submit" className="btn-esports text-xs">{isAr ? 'حدد معاد الماتش (القاهرة)' : 'Set match time (Cairo)'}</button>
                    </form>
                  ) : null}
                  {m.participant_a && m.participant_b ? (
                    <form action={resolveMatchAction} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5">
                      <input type="hidden" name="match_id" value={m.id} />
                      <input type="hidden" name="participant_a" value={m.participant_a} />
                      <input type="hidden" name="participant_b" value={m.participant_b} />
                      <input type="hidden" name="best_of" value={tour?.best_of ?? 1} />

                      <select
                        name="winner_side"
                        required
                        className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                      >
                        <option value="a">{isAr ? 'فوز الطرف A' : 'Winner: Side A'}</option>
                        <option value="b">{isAr ? 'فوز الطرف B' : 'Winner: Side B'}</option>
                      </select>

                      <input
                        name="score_a"
                        type="number"
                        min={0}
                        max={4}
                        defaultValue={m.score_a ?? 1}
                        aria-label="Score A"
                        className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                      />
                      <input
                        name="score_b"
                        type="number"
                        min={0}
                        max={4}
                        defaultValue={m.score_b ?? 0}
                        aria-label="Score B"
                        className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                      />
                      <input
                        name="note"
                        placeholder={isAr ? 'ملاحظة التحكيم (اختياري)' : 'Referee note (optional)'}
                        className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                      />
                      <button type="submit" className="btn-gold text-xs">
                        {isAr ? 'اعتماد النتيجة النهائية' : 'Resolve & Advance'}
                      </button>
                    </form>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">{isAr ? 'سجل التعديلات (آخر 60)' : 'Change history (last 60)'}</h2>
        {events === null ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'السجل مش متاح. اتأكد إن migration 035 متطبقة.' : 'The history is unavailable. Check that migration 035 is applied.'}
          </div>
        ) : events.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">{isAr ? 'لسه مفيش أحداث.' : 'Nothing recorded yet.'}</div>
        ) : (
          <div className="card-plain overflow-x-auto p-2">
            <table className="w-full text-start text-xs text-ink">
              <thead className="text-muted">
                <tr>
                  {(isAr ? ['الوقت', 'البطولة', 'مين', 'إيه اللي حصل', 'التفاصيل'] : ['Time', 'Tournament', 'Who', 'What', 'Details']).map((h) => (
                    <th key={h} className="p-2 text-start font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {events.map((e) => {
                  const tour = tournamentById.get(e.tournament_id);
                  return (
                    <tr key={e.id} className="border-t border-line align-top">
                      <td className="whitespace-nowrap p-2 text-muted">{formatEventTime(e.created_at)}</td>
                      <td className="p-2">{tour ? (isAr ? tour.title.ar : tour.title.en) : '—'}</td>
                      <td className="p-2">{eventRoleLabel(e.actor_role, isAr)}</td>
                      <td className="p-2">
                        {eventKindLabel(e.kind, isAr)}
                        {e.backfilled ? <span className="text-muted"> {isAr ? '(بيانات قديمة)' : '(older data)'}</span> : null}
                      </td>
                      <td className="p-2">
                        <bdi>{eventDetails(e, formatEventTime)}</bdi>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
