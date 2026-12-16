import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const MOJIBAKE = /\u0637\u00A7|\u0638\u201E|\u0637\u00A9|\u0637\u00B1|\u00E2\u20AC\u201D/;

function restoreCleanFromGit(relPath) {
  const full = join(root, relPath);
  const commits = execSync(`git log -n 20 --format=%H -- "${relPath}"`, { encoding: 'utf8' })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const hash of commits) {
    const content = execSync(`git show ${hash}:"${relPath}"`, {
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
    });
    if (!MOJIBAKE.test(content)) {
      writeFileSync(full, content, 'utf8');
      console.log(`[restored] ${relPath} (from ${hash.slice(0, 7)})`);
      return content;
    }
  }
  throw new Error(`No clean UTF-8 commit found for ${relPath}`);
}

function addNavKey(content, entry) {
  return content.replace(/(nav\s*:\s*\{)([^}]*)(\})/, (whole, open, body, close) => {
    if (/\btournaments\s*:/.test(body)) return whole;
    const nextBody = body.replace(/(verifications\s*:\s*[^,;\r\n]+)[,;]?/, `$1,\n    ${entry}`);
    return open + nextBody + close;
  });
}

// 1. Restore & cleanly patch i18n dictionaries
const arPath = 'apps/admin/src/lib/i18n/ar.ts';
const arClean = restoreCleanFromGit(arPath);
writeFileSync(join(root, arPath), addNavKey(arClean, "tournaments: '\u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062A',"), 'utf8');
console.log('[patched] apps/admin/src/lib/i18n/ar.ts');

const enPath = 'apps/admin/src/lib/i18n/en.ts';
const enClean = restoreCleanFromGit(enPath);
writeFileSync(join(root, enPath), addNavKey(enClean, "tournaments: 'Tournaments',"), 'utf8');
console.log('[patched] apps/admin/src/lib/i18n/en.ts');

// 2. Restore & cleanly patch NavLinks + Dashboard Layout
const navPath = 'apps/admin/src/components/NavLinks.tsx';
let navClean = restoreCleanFromGit(navPath);
if (!navClean.includes('Trophy')) {
  navClean = navClean
    .replace('import { BadgeCheck,', 'import { BadgeCheck, Trophy,')
    .replace('verifications: BadgeCheck,', 'verifications: BadgeCheck,\n  tournaments: Trophy,');
  writeFileSync(join(root, navPath), navClean, 'utf8');
  console.log('[patched] apps/admin/src/components/NavLinks.tsx');
}

const layoutPath = 'apps/admin/src/app/(dashboard)/layout.tsx';
let layoutClean = restoreCleanFromGit(layoutPath);
if (!layoutClean.includes("href: '/tournaments'")) {
  layoutClean = layoutClean.replace(
    "{ key: 'verifications' as const, href: '/verifications', label: t.nav.verifications },",
    "{ key: 'verifications' as const, href: '/verifications', label: t.nav.verifications },\n    { key: 'tournaments' as const, href: '/tournaments', label: t.nav.tournaments },",
  );
  writeFileSync(join(root, layoutPath), layoutClean, 'utf8');
  console.log('[patched] apps/admin/src/app/(dashboard)/layout.tsx');
}

// 3. Restore & cleanly patch mobile asset-slots.json if present
const slotsPath = 'apps/mobile/src/assets/asset-slots.json';
if (existsSync(join(root, slotsPath))) {
  const slotsClean = restoreCleanFromGit(slotsPath).replace(/(borders\/[a-z0-9-]+)\.png/g, '$1.webp');
  writeFileSync(join(root, slotsPath), slotsClean, 'utf8');
  console.log('[patched] apps/mobile/src/assets/asset-slots.json');
}

// 4. Rewrite tournaments/page.tsx in clean UTF-8
const errorsTs = readFileSync(join(root, 'apps/admin/src/lib/db/errors.ts'), 'utf8');
const resultProp = /\bdata\s*:/.test(errorsTs) ? 'data' : 'value';

const tournamentsPage = `import { redirect } from 'next/navigation';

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
        {isAr ? \`تعذر تحميل بيانات البطولات: \${loaded.error}\` : \`Failed to load tournaments: \${loaded.error}\`}
      </div>
    );
  }

  const dashboard: TournamentsDashboardData = loaded.${resultProp};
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
          {isAr ? \`تم تنفيذ العملية بنجاح (\${notice})\` : \`Action completed (\${notice})\`}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? \`تعذر تنفيذ العملية: \${error}\` : \`Action failed: \${error}\`}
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
                        {t.slug} • {t.team_size === 5 ? '5v5' : '1v1'} • BO{t.best_of}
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
                        {Number(t.entry_fee_egp) > 0 ? \`\${t.entry_fee_egp} EGP\` : isAr ? 'مجاني' : 'Free'}
                      </strong>
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {t.status === 'registration' ? (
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
                        {tour ? (isAr ? tour.title.ar : tour.title.en) : m.tournament_id} — Round {m.round} #{m.position + 1}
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
    </div>
  );
}
`;

writeFileSync(join(root, 'apps/admin/src/app/(dashboard)/tournaments/page.tsx'), tournamentsPage, 'utf8');
console.log('[rewritten] apps/admin/src/app/(dashboard)/tournaments/page.tsx');

console.log('\n=== Verifying Admin Tests & Typecheck ===');
execSync('npm --prefix apps/admin test', { stdio: 'inherit' });
execSync('npm --prefix apps/admin run typecheck', { stdio: 'inherit' });
console.log('\nFIXED! Refresh http://localhost:3100 now.');