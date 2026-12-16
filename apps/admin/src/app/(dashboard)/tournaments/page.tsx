import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import {
  createTournamentAction,
  finalizeStaleReportsAction,
  generateBracketAction,
  resolveMatchAction,
  updateTournamentStatusAction,
} from '@/features/tournaments/actions';
import { loadTournamentsDashboard, type TournamentsDashboardData } from '@/features/tournaments/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function TournamentsPage({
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

  const loaded = await loadTournamentsDashboard(db);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? `طھط¹ط°ط± طھط­ظ…ظٹظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¨ط·ظˆظ„ط§طھ: ${loaded.error}` : `Failed to load tournaments: ${loaded.error}`}
      </div>
    );
  }

  const dashboard: TournamentsDashboardData = loaded.data;
  const { tournaments, registrationCounts, matches, disputesByMatch, evidenceUrls } = dashboard;
  const tournamentById = new Map(tournaments.map((t) => [t.id, t]));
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
            {isAr ? 'ط¥ط¯ط§ط±ط© ط§ظ„ط¨ط·ظˆظ„ط§طھ ظˆط§ظ„ظ†ط²ط§ط¹ط§طھ' : 'Tournaments & Match Disputes'}
          </h1>
          <p className="mt-1 text-sm text-purple-100/90">
            {isAr
              ? 'ط¥ظ†ط´ط§ط، ط§ظ„ط¨ط·ظˆظ„ط§طھ ط§ظ„ط±ط³ظ…ظٹط©طŒ طھظˆظ„ظٹط¯ ط¬ط¯ط§ظˆظ„ ط§ظ„ظ…ظˆط§ط¬ظ‡ط§طھ (Brackets)طŒ ظˆط­ط³ظ… ظ†طھط§ط¦ط¬ ط§ظ„ظ…ط¨ط§ط±ظٹط§طھ ط§ظ„ظ…طھظ†ط§ط²ط¹ ط¹ظ„ظٹظ‡ط§.'
              : 'Create official tournaments, generate single-elimination brackets, and resolve disputed matches.'}
          </p>
        </div>
        <form action={finalizeStaleReportsAction}>
          <button type="submit" className="btn-gold">
            {isAr ? 'ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ط¹ظ„ظ‚ط© (+24 ط³ط§ط¹ط©)' : 'Auto-Finalize Stale Results (+24h)'}
          </button>
        </form>
      </div>

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? `طھظ… طھظ†ظپظٹط° ط§ظ„ط¹ظ…ظ„ظٹط© ط¨ظ†ط¬ط§ط­ (${notice})` : `Action completed (${notice})`}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? `طھط¹ط°ط± طھظ†ظپظٹط° ط§ظ„ط¹ظ…ظ„ظٹط©: ${error}` : `Action failed: ${error}`}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatKpiCard
          title={isAr ? 'ط¨ط·ظˆظ„ط§طھ ظ…ظپطھظˆط­ط© ظ„ظ„طھط³ط¬ظٹظ„' : 'Open Registration'}
          value={openRegCount}
          accent="gold"
        />
        <StatKpiCard
          title={isAr ? 'ط¨ط·ظˆظ„ط§طھ ط¬ط§ط±ظٹط© ط­ط§ظ„ظٹط§ظ‹' : 'Live Tournaments'}
          value={inProgressCount}
          accent="purple"
        />
        <StatKpiCard
          title={isAr ? 'ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…ط´ط§ط±ظƒظٹظ† ط§ظ„ظ…ط³ط¬ظ„ظٹظ†' : 'Registered Entries'}
          value={totalRegs}
          accent="green"
        />
        <StatKpiCard
          title={isAr ? 'ظ†ط²ط§ط¹ط§طھ ظ…ظپطھظˆط­ط© طھط­طھط§ط¬ ط­ط³ظ…' : 'Open Match Disputes'}
          value={disputedCount}
          accent={disputedCount > 0 ? 'red' : 'purple'}
        />
      </section>

      {/* Create New Tournament */}
      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? '+ ط¥ظ†ط´ط§ط، ط¨ط·ظˆظ„ط© ط¬ط¯ظٹط¯ط©' : '+ Create New Tournament'}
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
              {isAr ? 'ط§ط³ظ… ط§ظ„ط¨ط·ظˆظ„ط© (ط¹ط±ط¨ظٹ)' : 'Title (Arabic)'}
            </label>
            <input
              name="title_ar"
              required
              placeholder="ط¨ط·ظˆظ„ط© ظ…ظˆظٹط§ ط¨ط±ظˆ ط§ظ„ط£ط³ط¨ظˆط¹ظٹط©"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'ط§ط³ظ… ط§ظ„ط¨ط·ظˆظ„ط© (ط¥ظ†ط¬ظ„ظٹط²ظٹ)' : 'Title (English)'}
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
              {isAr ? 'ظ†ط¸ط§ظ… ط§ظ„ظپط±ظٹظ‚' : 'Team Format'}
            </label>
            <select
              name="team_size"
              defaultValue="5"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            >
              <option value="5">{isAr ? 'ظپط±ظ‚ ظƒط§ظ…ظ„ط© (5v5)' : '5v5 Teams'}</option>
              <option value="1">{isAr ? 'ظپط±ط¯ظٹ (1v1 Solo)' : '1v1 Solo'}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'ط§ظ„ط­ط¯ ط§ظ„ط£ظ‚طµظ‰ ظ„ظ„ظ…ط´ط§ط±ظƒظٹظ†' : 'Max Participants'}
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
              {isAr ? 'ظپطھط­ ط§ظ„طھط³ط¬ظٹظ„' : 'Registration Opens'}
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
              {isAr ? 'ط¥ط؛ظ„ط§ظ‚ ط§ظ„طھط³ط¬ظٹظ„' : 'Registration Closes'}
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
              {isAr ? 'ظ…ظˆط¹ط¯ ط§ظ†ط·ظ„ط§ظ‚ ط§ظ„ط¨ط·ظˆظ„ط©' : 'Tournament Starts'}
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
              {isAr ? 'ط±ط³ظˆظ… ط§ظ„ط§ط´طھط±ط§ظƒ (ط¬ظ†ظٹظ‡ ظ…طµط±ظٹ)' : 'Entry Fee (EGP)'}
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
              {isAr ? 'ط§ظ„ط¬ط§ط¦ط²ط© (ط¹ط±ط¨ظٹ)' : 'Prize Pool (AR)'}
            </label>
            <input
              name="prize_ar"
              placeholder="2000 ط¬ظ†ظٹظ‡ + ط¥ط·ط§ط±ط§طھ Mythic"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'ط§ظ„ط¬ط§ط¦ط²ط© (ط¥ظ†ط¬ظ„ظٹط²ظٹ)' : 'Prize Pool (EN)'}
            </label>
            <input
              name="prize_en"
              placeholder="2000 EGP + Mythic Borders"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button type="submit" className="btn-esports">
              {isAr ? 'ظ†ط´ط± ط§ظ„ط¨ط·ظˆظ„ط© ظˆظپطھط­ ط§ظ„طھط³ط¬ظٹظ„' : 'Publish & Open Registration'}
            </button>
          </div>
        </form>
      </section>

      {/* Tournaments List */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? 'ط§ظ„ط¨ط·ظˆظ„ط§طھ ط§ظ„ط­ط§ظ„ظٹط© ظˆط§ظ„ط³ط§ط¨ظ‚ط©' : 'Active & Past Tournaments'}
        </h2>
        {tournaments.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'ظ„ط§ طھظˆط¬ط¯ ط¨ط·ظˆظ„ط§طھ ظ…ط³ط¬ظ„ط© ط¨ط¹ط¯.' : 'No tournaments created yet.'}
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
                        {t.slug} â€¢ {t.team_size === 5 ? '5v5' : '1v1'} â€¢ BO{t.best_of}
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
                      {isAr ? 'ط§ظ„ظ…ط³ط¬ظ„ظˆظ†:' : 'Participants:'}{' '}
                      <strong className="text-ink">
                        {count} / {t.max_participants}
                      </strong>
                    </span>
                    <span>
                      {isAr ? 'ط§ظ„ط±ط³ظˆظ…:' : 'Fee:'}{' '}
                      <strong className="text-gold-hi">
                        {Number(t.entry_fee_egp) > 0 ? `${t.entry_fee_egp} EGP` : isAr ? 'ظ…ط¬ط§ظ†ظٹ' : 'Free'}
                      </strong>
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {t.status === 'registration' ? (
                      <form action={generateBracketAction}>
                        <input type="hidden" name="id" value={t.id} />
                        <button type="submit" className="btn-esports text-xs">
                          {isAr ? 'ط¥ط؛ظ„ط§ظ‚ ط§ظ„طھط³ط¬ظٹظ„ ظˆطھظˆظ„ظٹط¯ ط§ظ„ط¬ط¯ظˆظ„ (Bracket)' : 'Generate Bracket & Start'}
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
                          {isAr ? 'ط¥ظ„ط؛ط§ط، ط§ظ„ط¨ط·ظˆظ„ط©' : 'Cancel'}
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

      {/* Match Disputes & Referee Queue */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? 'ط·ط§ط¨ظˆط± طھط­ظƒظٹظ… ط§ظ„ظ…ط¨ط§ط±ظٹط§طھ ظˆط§ظ„ظ†ط²ط§ط¹ط§طھ' : 'Match Referee & Disputes Queue'}
        </h2>
        {matches.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'ظ„ط§ طھظˆط¬ط¯ ظ…ط¨ط§ط±ظٹط§طھ ظ…ط¹ظ„ظ‚ط© ط£ظˆ ظ†ط²ط§ط¹ط§طھ ط­ط§ظ„ظٹط§ظ‹.' : 'No active matches or disputes right now.'}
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
                        {tour ? (isAr ? tour.title.ar : tour.title.en) : m.tournament_id} â€” Round {m.round} #{m.position + 1}
                      </p>
                      <p className="ltr-term text-xs text-muted">
                        A: {m.participant_a ?? 'TBD'} vs B: {m.participant_b ?? 'TBD'} (BO{tour?.best_of ?? 1})
                      </p>
                    </div>
                    <StatusPill tone={m.status === 'disputed' ? 'live' : m.status === 'awaiting_confirmation' ? 'gold' : 'purple'}>
                      {m.status}
                    </StatusPill>
                  </div>

                  {dispute ? (
                    <div className="mt-3 rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-ink">
                      <strong>{isAr ? 'ط³ط¨ط¨ ط§ظ„ظ†ط²ط§ط¹:' : 'Dispute reason:'}</strong> {dispute.reason}
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-3 text-xs">
                    {matchShot ? (
                      <a href={matchShot} target="_blank" rel="noreferrer" className="text-gold-hi underline">
                        {isAr ? 'ط¹ط±ط¶ ظ„ظ‚ط·ط© ط§ظ„ظ†طھظٹط¬ط© ط§ظ„ظ…ط¨ظ„ط؛ط©' : 'View Reported Screenshot'}
                      </a>
                    ) : null}
                    {disputeShot ? (
                      <a href={disputeShot} target="_blank" rel="noreferrer" className="text-danger underline">
                        {isAr ? 'ط¹ط±ط¶ ظ„ظ‚ط·ط© ط§ظ„ط§ط¹طھط±ط§ط¶' : 'View Dispute Evidence'}
                      </a>
                    ) : null}
                  </div>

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
                        <option value="a">{isAr ? 'ظپظˆط² ط§ظ„ط·ط±ظپ A' : 'Winner: Side A'}</option>
                        <option value="b">{isAr ? 'ظپظˆط² ط§ظ„ط·ط±ظپ B' : 'Winner: Side B'}</option>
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
                        placeholder={isAr ? 'ظ…ظ„ط§ط­ط¸ط© ط§ظ„طھط­ظƒظٹظ… (ط§ط®طھظٹط§ط±ظٹ)' : 'Referee note (optional)'}
                        className="rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                      />
                      <button type="submit" className="btn-gold text-xs">
                        {isAr ? 'ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ†طھظٹط¬ط© ط§ظ„ظ†ظ‡ط§ط¦ظٹط©' : 'Resolve & Advance'}
                      </button>
                    </form>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}