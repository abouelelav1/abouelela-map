import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const admin = join(root, 'apps', 'admin');
const mobile = join(root, 'apps', 'mobile');

function writeOut(base, relPath, content) {
  const full = join(base, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  console.log(`[ok] ${full.replace(root + '\\', '').replace(root + '/', '')}`);
}

const errorsTs = readFileSync(join(admin, 'src/lib/db/errors.ts'), 'utf8');
const resultProp = /\bdata\s*:/.test(errorsTs) ? 'data' : 'value';

// ===========================================================================
// PART A: ADMIN DASHBOARD (/missions)
// ===========================================================================

writeOut(
  admin,
  'src/features/missions/domain/missions.ts',
  `export const MISSION_CADENCES = ['daily', 'weekly', 'season'] as const;
export type MissionCadence = (typeof MISSION_CADENCES)[number];

export const MISSION_EVENT_KEYS = [
  'daily_login',
  'open_hero',
  'view_counter',
  'save_build',
  'share_build',
  'complete_draft',
  'tournament_match_played',
  'verify_profile',
] as const;
export type MissionEventKey = (typeof MISSION_EVENT_KEYS)[number];

export interface MissionInput {
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  cadence: string;
  eventKey: string;
  targetCount: number;
  xpReward: number;
}

export interface ValidMissionInput {
  slug: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  cadence: MissionCadence;
  eventKey: MissionEventKey;
  targetCount: number;
  xpReward: number;
}

export const STARTER_MISSIONS: readonly ValidMissionInput[] = [
  {
    slug: 'daily-check-in',
    titleAr: 'تسجيل الدخول اليومي',
    titleEn: 'Daily Check-In',
    descriptionAr: 'افتح ساحة المهام في MOBA PRO يومياً لتحصل على XP مجاني.',
    descriptionEn: 'Open the MOBA PRO Missions hub daily for instant XP.',
    cadence: 'daily',
    eventKey: 'daily_login',
    targetCount: 1,
    xpReward: 25,
  },
  {
    slug: 'daily-counter-scout',
    titleAr: 'دراسة كاونتر بطل',
    titleEn: 'Counter Scout',
    descriptionAr: 'استعرض دليل الكاونتر لبطلين لتطوير قرارات الدرافت.',
    descriptionEn: 'Inspect counter guides for 2 heroes to sharpen your draft.',
    cadence: 'daily',
    eventKey: 'view_counter',
    targetCount: 2,
    xpReward: 40,
  },
  {
    slug: 'weekly-draft-strategist',
    titleAr: 'محلل الدرافت الأسبوعي',
    titleEn: 'Weekly Draft Strategist',
    descriptionAr: 'أكمل تحليل 3 مباريات في مساعد الدرافت 5v5 هذا الأسبوع.',
    descriptionEn: 'Complete 3 team analyses in the 5v5 Draft Assistant this week.',
    cadence: 'weekly',
    eventKey: 'complete_draft',
    targetCount: 3,
    xpReward: 120,
  },
  {
    slug: 'weekly-build-architect',
    titleAr: 'مهندس البلدات',
    titleEn: 'Build Architect',
    descriptionAr: 'احفظ أو شارك بيلد مخصص لأبطالك المفضلين.',
    descriptionEn: 'Save 2 custom hero builds for your main roles.',
    cadence: 'weekly',
    eventKey: 'save_build',
    targetCount: 2,
    xpReward: 100,
  },
  {
    slug: 'season-verified-pro',
    titleAr: 'توثيق حساب الموسم',
    titleEn: 'Season Verified Pro',
    descriptionAr: 'أكمل توثيق حسابك الموسمي (90 يوم) للمشاركة في البطولات.',
    descriptionEn: 'Complete your 90-day seasonal player verification.',
    cadence: 'season',
    eventKey: 'verify_profile',
    targetCount: 1,
    xpReward: 300,
  },
  {
    slug: 'season-tournament-warrior',
    titleAr: 'محارب البطولات',
    titleEn: 'Tournament Warrior',
    descriptionAr: 'العب 3 مباريات رسمية في بطولات MOBA PRO هذا الموسم.',
    descriptionEn: 'Play 3 official MOBA PRO tournament matches this season.',
    cadence: 'season',
    eventKey: 'tournament_match_played',
    targetCount: 3,
    xpReward: 500,
  },
];

export function validateMissionInput(
  input: MissionInput,
): { ok: true; data: ValidMissionInput } | { ok: false; error: string } {
  const slug = input.slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 64) {
    return { ok: false, error: 'bad_slug' };
  }
  const titleAr = input.titleAr.trim();
  const titleEn = input.titleEn.trim();
  if (titleAr.length < 3 || titleEn.length < 3) {
    return { ok: false, error: 'bad_title' };
  }
  if (!(MISSION_CADENCES as readonly string[]).includes(input.cadence)) {
    return { ok: false, error: 'bad_cadence' };
  }
  if (!(MISSION_EVENT_KEYS as readonly string[]).includes(input.eventKey)) {
    return { ok: false, error: 'bad_event_key' };
  }
  if (!Number.isInteger(input.targetCount) || input.targetCount < 1 || input.targetCount > 100) {
    return { ok: false, error: 'bad_target' };
  }
  if (!Number.isInteger(input.xpReward) || input.xpReward < 1 || input.xpReward > 1000) {
    return { ok: false, error: 'bad_xp' };
  }
  return {
    ok: true,
    data: {
      slug,
      titleAr,
      titleEn,
      descriptionAr: input.descriptionAr?.trim() || null,
      descriptionEn: input.descriptionEn?.trim() || null,
      cadence: input.cadence as MissionCadence,
      eventKey: input.eventKey as MissionEventKey,
      targetCount: input.targetCount,
      xpReward: input.xpReward,
    },
  };
}
`,
);

writeOut(
  admin,
  'src/features/missions/domain/missions.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { STARTER_MISSIONS, validateMissionInput } from './missions';

describe('admin XP missions domain', () => {
  it('validates all starter missions without errors', () => {
    for (const m of STARTER_MISSIONS) {
      const res = validateMissionInput({
        ...m,
        descriptionAr: m.descriptionAr ?? undefined,
        descriptionEn: m.descriptionEn ?? undefined,
      });
      assert.equal(res.ok, true, \`starter mission \${m.slug} should be valid\`);
    }
  });

  it('rejects out-of-range targets, xp rewards and invalid event keys', () => {
    const base = {
      slug: 'daily-test-1',
      titleAr: 'مهمة تجريبية',
      titleEn: 'Test Mission',
      cadence: 'daily',
      eventKey: 'daily_login',
      targetCount: 1,
      xpReward: 50,
    };
    assert.deepEqual(validateMissionInput({ ...base, targetCount: 101 }), { ok: false, error: 'bad_target' });
    assert.deepEqual(validateMissionInput({ ...base, xpReward: 1500 }), { ok: false, error: 'bad_xp' });
    assert.deepEqual(validateMissionInput({ ...base, eventKey: 'hacked_event' }), { ok: false, error: 'bad_event_key' });
    assert.deepEqual(validateMissionInput({ ...base, cadence: 'yearly' }), { ok: false, error: 'bad_cadence' });
  });
});
`,
);

writeOut(
  admin,
  'src/features/missions/repository.ts',
  `import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import {
  STARTER_MISSIONS,
  type MissionCadence,
  type MissionEventKey,
  type ValidMissionInput,
} from './domain/missions';

export interface MissionRow {
  id: string;
  slug: string;
  title: Localized;
  description: Localized | null;
  cadence: MissionCadence;
  event_key: MissionEventKey;
  target_count: number;
  xp_reward: number;
  is_active: boolean;
  created_at: string;
}

export interface MissionsDashboardData {
  missions: MissionRow[];
  claimCounts: Map<string, number>;
  totalClaims: number;
}

export async function loadMissionsDashboard(db: SupabaseClient): Promise<Result<MissionsDashboardData>> {
  const [mRes, pRes] = await Promise.all([
    db
      .from('xp_missions')
      .select('id,slug,title,description,cadence,event_key,target_count,xp_reward,is_active,created_at')
      .order('is_active', { ascending: false })
      .order('cadence', { ascending: true })
      .order('xp_reward', { ascending: false }),
    db
      .from('user_mission_progress')
      .select('mission_id')
      .not('claimed_at', 'is', null),
  ]);

  if (mRes.error) return fail(mapDbError(mRes.error) ?? 'unknown');

  const claimCounts = new Map<string, number>();
  const claimedRows = (pRes.data ?? []) as { mission_id: string }[];
  for (const r of claimedRows) {
    claimCounts.set(r.mission_id, (claimCounts.get(r.mission_id) ?? 0) + 1);
  }

  return ok({
    missions: (mRes.data ?? []) as MissionRow[],
    claimCounts,
    totalClaims: claimedRows.length,
  });
}

export async function createMission(db: SupabaseClient, input: ValidMissionInput): Promise<Result<void>> {
  const { error } = await db.from('xp_missions').insert({
    slug: input.slug,
    title: { ar: input.titleAr, en: input.titleEn },
    description:
      input.descriptionAr || input.descriptionEn
        ? { ar: input.descriptionAr ?? input.titleAr, en: input.descriptionEn ?? input.titleEn }
        : null,
    cadence: input.cadence,
    event_key: input.eventKey,
    target_count: input.targetCount,
    xp_reward: input.xpReward,
    is_active: true,
  });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function toggleMissionActive(db: SupabaseClient, id: string, nextActive: boolean): Promise<Result<void>> {
  const { error } = await db.from('xp_missions').update({ is_active: nextActive }).eq('id', id);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function deleteMission(db: SupabaseClient, id: string): Promise<Result<void>> {
  const { error } = await db.from('xp_missions').delete().eq('id', id);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}

export async function seedStarterMissions(db: SupabaseClient): Promise<Result<void>> {
  const rows = STARTER_MISSIONS.map((m) => ({
    slug: m.slug,
    title: { ar: m.titleAr, en: m.titleEn },
    description: m.descriptionAr && m.descriptionEn ? { ar: m.descriptionAr, en: m.descriptionEn } : null,
    cadence: m.cadence,
    event_key: m.eventKey,
    target_count: m.targetCount,
    xp_reward: m.xpReward,
    is_active: true,
  }));
  const { error } = await db.from('xp_missions').upsert(rows, { onConflict: 'slug', ignoreDuplicates: true });
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}
`,
);

writeOut(
  admin,
  'src/features/missions/actions.ts',
  `'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { validateMissionInput } from './domain/missions';
import { createMission, deleteMission, seedStarterMissions, toggleMissionActive } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function go(params: Record<string, string>): never {
  redirect(\`/missions?\${new URLSearchParams(params).toString()}\`);
}

export async function createMissionAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const parsed = validateMissionInput({
    slug: String(fd.get('slug') ?? ''),
    titleAr: String(fd.get('title_ar') ?? ''),
    titleEn: String(fd.get('title_en') ?? ''),
    descriptionAr: String(fd.get('description_ar') ?? ''),
    descriptionEn: String(fd.get('description_en') ?? ''),
    cadence: String(fd.get('cadence') ?? 'daily'),
    eventKey: String(fd.get('event_key') ?? 'daily_login'),
    targetCount: Number(fd.get('target_count') ?? 1),
    xpReward: Number(fd.get('xp_reward') ?? 25),
  });
  if (!parsed.ok) go({ error: parsed.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await createMission(db, parsed.data);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'created' });
}

export async function toggleMissionAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const nextActive = String(fd.get('next_active') ?? '') === 'true';
  if (!UUID.test(id)) go({ error: 'invalid_id' });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await toggleMissionActive(db, id, nextActive);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'updated' });
}

export async function deleteMissionAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) go({ error: 'invalid_id' });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await deleteMission(db, id);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'deleted' });
}

export async function seedStarterMissionsAction(): Promise<void> {
  await requireAdmin();
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await seedStarterMissions(db);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/missions');
  go({ notice: 'seeded' });
}
`,
);

writeOut(
  admin,
  'src/app/(dashboard)/missions/loading.tsx',
  `export default function MissionsLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="card-plain h-20 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
      </div>
      <div className="card-plain h-72 w-full" />
    </div>
  );
}
`,
);

writeOut(
  admin,
  'src/app/(dashboard)/missions/page.tsx',
  `import { redirect } from 'next/navigation';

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
        {isAr ? \`تعذر تحميل المهام: \${loaded.error}\` : \`Failed to load missions: \${loaded.error}\`}
      </div>
    );
  }

  const dashboard: MissionsDashboardData = loaded.${resultProp};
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
              ? 'مهام يومية وأسبوعية وموسمية تمنح اللاعبين نقاط XP فقط (بدون أي عملات افتراضية).'
              : 'Daily, weekly and seasonal missions rewarding pure XP only (zero virtual coins).'}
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
          {isAr ? \`تم تنفيذ العملية بنجاح (\${notice})\` : \`Action completed (\${notice})\`}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? \`تعذر تنفيذ العملية: \${error}\` : \`Action failed: \${error}\`}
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
                  <StatusPill tone={m.is_active ? 'gold' : 'muted'}>+{m.xp_reward} XP</StatusPill>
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
`,
);

// Wire /missions into Admin NavLinks, layout, and i18n
const navPath = join(admin, 'src/components/NavLinks.tsx');
let navTxt = readFileSync(navPath, 'utf8');
if (!navTxt.includes('missions:')) {
  navTxt = navTxt
    .replace('import { BadgeCheck,', 'import { BadgeCheck, Target,')
    .replace('tournaments: Trophy,', 'tournaments: Trophy,\n  missions: Target,');
  writeFileSync(navPath, navTxt, 'utf8');
  console.log('[ok] apps/admin/src/components/NavLinks.tsx updated');
}

function addAdminNavKey(filePath, entry) {
  const txt = readFileSync(filePath, 'utf8');
  const next = txt.replace(/(nav\s*:\s*\{)([^}]*)(\})/, (whole, open, body, close) => {
    if (/\bmissions\s*:/.test(body)) return whole;
    const updated = body.replace(/(tournaments\s*:\s*[^,;\r\n]+)[,;]?/, `$1,\n    ${entry}`);
    return open + updated + close;
  });
  writeFileSync(filePath, next, 'utf8');
  console.log(`[ok] ${filePath.replace(root + '\\', '').replace(root + '/', '')} updated`);
}

addAdminNavKey(join(admin, 'src/lib/i18n/ar.ts'), "missions: 'مهام الـ XP',");
addAdminNavKey(join(admin, 'src/lib/i18n/en.ts'), "missions: 'XP Missions',");

const idxPath = join(admin, 'src/lib/i18n/index.ts');
if (existsSync(idxPath) && /tournaments\s*:\s*string/.test(readFileSync(idxPath, 'utf8'))) {
  addAdminNavKey(idxPath, 'missions: string;');
}

const adminLayoutPath = join(admin, 'src/app/(dashboard)/layout.tsx');
let adminLayout = readFileSync(adminLayoutPath, 'utf8');
if (!adminLayout.includes("href: '/missions'")) {
  adminLayout = adminLayout.replace(
    "{ key: 'tournaments' as const, href: '/tournaments', label: t.nav.tournaments },",
    "{ key: 'tournaments' as const, href: '/tournaments', label: t.nav.tournaments },\n    { key: 'missions' as const, href: '/missions', label: t.nav.missions },",
  );
  writeFileSync(adminLayoutPath, adminLayout, 'utf8');
  console.log('[ok] apps/admin/src/app/(dashboard)/layout.tsx updated');
}

// ===========================================================================
// PART B: MOBILE APP (/missions)
// ===========================================================================

writeOut(
  mobile,
  'src/domain/missions/rules.ts',
  `export type MissionCadence = 'daily' | 'weekly' | 'season';

export type ClientMissionEvent =
  | 'daily_login'
  | 'open_hero'
  | 'view_counter'
  | 'save_build'
  | 'share_build'
  | 'complete_draft';

export type MissionEventKey = ClientMissionEvent | 'tournament_match_played' | 'verify_profile';

export type MissionState = 'in_progress' | 'claimable' | 'claimed';

export interface MissionLocalizedText {
  ar: string;
  en: string;
}

export interface MissionWithProgress {
  id: string;
  slug: string;
  title: MissionLocalizedText;
  description: MissionLocalizedText | null;
  cadence: MissionCadence;
  eventKey: MissionEventKey;
  targetCount: number;
  xpReward: number;
  progress: number;
  completedAt: string | null;
  claimedAt: string | null;
}

export type MissionActionError =
  | 'offline'
  | 'signed_out'
  | 'not_completed'
  | 'already_claimed'
  | 'not_found'
  | 'unknown';

export const CLIENT_MISSION_EVENTS: readonly ClientMissionEvent[] = [
  'daily_login',
  'open_hero',
  'view_counter',
  'save_build',
  'share_build',
  'complete_draft',
] as const;

export function getMissionState(m: Pick<MissionWithProgress, 'progress' | 'targetCount' | 'completedAt' | 'claimedAt'>): MissionState {
  if (m.claimedAt) return 'claimed';
  if (m.completedAt || m.progress >= m.targetCount) return 'claimable';
  return 'in_progress';
}

export function getMissionProgressPercent(progress: number, targetCount: number): number {
  if (targetCount <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((progress / targetCount) * 100)));
}

/** Claimable first, then in_progress, then claimed. */
export function sortMissionsForDisplay(items: readonly MissionWithProgress[]): MissionWithProgress[] {
  const rank: Record<MissionState, number> = { claimable: 0, in_progress: 1, claimed: 2 };
  return [...items].sort((a, b) => {
    const diff = rank[getMissionState(a)] - rank[getMissionState(b)];
    if (diff !== 0) return diff;
    return b.xpReward - a.xpReward;
  });
}

export function summarizeMissionXp(items: readonly MissionWithProgress[]): {
  claimedXp: number;
  claimableCount: number;
  completedCount: number;
} {
  let claimedXp = 0;
  let claimableCount = 0;
  let completedCount = 0;
  for (const m of items) {
    const st = getMissionState(m);
    if (st === 'claimed') {
      claimedXp += m.xpReward;
      completedCount += 1;
    } else if (st === 'claimable') {
      claimableCount += 1;
      completedCount += 1;
    }
  }
  return { claimedXp, claimableCount, completedCount };
}

export function mapMissionError(error: { message?: string | null } | null | undefined): MissionActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('not completed yet')) return 'not_completed';
  if (msg.includes('already claimed')) return 'already_claimed';
  if (msg.includes('mission not found')) return 'not_found';
  return 'unknown';
}
`,
);

writeOut(
  mobile,
  'src/domain/missions/__tests__/rules.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getMissionProgressPercent,
  getMissionState,
  mapMissionError,
  sortMissionsForDisplay,
  summarizeMissionXp,
  type MissionWithProgress,
} from '../rules';

const baseMission = (over: Partial<MissionWithProgress>): MissionWithProgress => ({
  id: 'm1',
  slug: 'test',
  title: { ar: 'مهمة', en: 'Mission' },
  description: null,
  cadence: 'daily',
  eventKey: 'daily_login',
  targetCount: 2,
  xpReward: 50,
  progress: 0,
  completedAt: null,
  claimedAt: null,
  ...over,
});

describe('mobile XP missions domain', () => {
  it('computes state, progress percentage and XP summary accurately', () => {
    const items: MissionWithProgress[] = [
      baseMission({ id: 'claimed', progress: 2, completedAt: '2026-12-16T10:00:00Z', claimedAt: '2026-12-16T10:05:00Z', xpReward: 100 }),
      baseMission({ id: 'open', progress: 1, xpReward: 40 }),
      baseMission({ id: 'ready', progress: 2, completedAt: '2026-12-16T10:00:00Z', xpReward: 75 }),
    ];

    assert.equal(getMissionState(items[0]!), 'claimed');
    assert.equal(getMissionState(items[1]!), 'in_progress');
    assert.equal(getMissionState(items[2]!), 'claimable');
    assert.equal(getMissionProgressPercent(1, 2), 50);
    assert.equal(getMissionProgressPercent(5, 2), 100);

    const sorted = sortMissionsForDisplay(items);
    assert.deepEqual(sorted.map((x) => x.id), ['ready', 'open', 'claimed']);
    assert.deepEqual(summarizeMissionXp(items), {
      claimedXp: 100,
      claimableCount: 1,
      completedCount: 2,
    });
  });

  it('maps RPC errors to clean codes', () => {
    assert.equal(mapMissionError({ message: 'reward already claimed' }), 'already_claimed');
    assert.equal(mapMissionError({ message: 'mission is not completed yet' }), 'not_completed');
    assert.equal(mapMissionError({ message: 'sign in required' }), 'signed_out');
  });
});
`,
);

writeOut(
  mobile,
  'src/services/missions/missionsService.ts',
  `import {
  mapMissionError,
  type ClientMissionEvent,
  type MissionActionError,
  type MissionCadence,
  type MissionEventKey,
  type MissionLocalizedText,
  type MissionWithProgress,
} from '@/domain/missions/rules';
import { getSupabaseClient } from '@/lib/supabase';

export class MissionActionFailure extends Error {
  constructor(readonly code: MissionActionError) {
    super(code);
    this.name = 'MissionActionFailure';
  }
}

function asLocalized(raw: unknown, fallback = ''): MissionLocalizedText {
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const ar = typeof o.ar === 'string' ? o.ar : fallback;
    const en = typeof o.en === 'string' ? o.en : ar || fallback;
    return { ar: ar || en, en: en || ar };
  }
  return { ar: fallback, en: fallback };
}

function asOptionalLocalized(raw: unknown): MissionLocalizedText | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = asLocalized(raw);
  return parsed.ar || parsed.en ? parsed : null;
}

export async function recordMissionEvent(eventKey: ClientMissionEvent): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return 0;
  const { data, error } = await supabase.rpc('record_mission_event', { p_event_key: eventKey });
  if (error) return 0;
  return Number(data ?? 0);
}

export async function fetchMissionsWithProgress(userId: string | null): Promise<MissionWithProgress[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const [missionsRes, dailyKeyRes, weeklyKeyRes, seasonKeyRes] = await Promise.all([
    supabase
      .from('xp_missions')
      .select('id,slug,title,description,cadence,event_key,target_count,xp_reward')
      .eq('is_active', true)
      .order('xp_reward', { ascending: false }),
    supabase.rpc('mission_period_key', { p_cadence: 'daily' }),
    supabase.rpc('mission_period_key', { p_cadence: 'weekly' }),
    supabase.rpc('mission_period_key', { p_cadence: 'season' }),
  ]);

  if (missionsRes.error) throw new MissionActionFailure(mapMissionError(missionsRes.error));

  const periodByCadence: Record<MissionCadence, string> = {
    daily: String(dailyKeyRes.data ?? ''),
    weekly: String(weeklyKeyRes.data ?? ''),
    season: String(seasonKeyRes.data ?? ''),
  };

  const progressMap = new Map<string, { progress: number; completedAt: string | null; claimedAt: string | null }>();
  if (userId) {
    const keys = Object.values(periodByCadence).filter(Boolean);
    if (keys.length) {
      const pRes = await supabase
        .from('user_mission_progress')
        .select('mission_id,period_key,progress,completed_at,claimed_at')
        .eq('user_id', userId)
        .in('period_key', keys);

      for (const row of (pRes.data ?? []) as Record<string, unknown>[]) {
        const key = \`\${String(row.mission_id)}::\${String(row.period_key)}\`;
        progressMap.set(key, {
          progress: Number(row.progress ?? 0),
          completedAt: row.completed_at ? String(row.completed_at) : null,
          claimedAt: row.claimed_at ? String(row.claimed_at) : null,
        });
      }
    }
  }

  return ((missionsRes.data ?? []) as Record<string, unknown>[]).map((row) => {
    const id = String(row.id);
    const cadence = String(row.cadence ?? 'daily') as MissionCadence;
    const periodKey = periodByCadence[cadence];
    const prog = progressMap.get(\`\${id}::\${periodKey}\`);
    return {
      id,
      slug: String(row.slug ?? ''),
      title: asLocalized(row.title, 'XP Mission'),
      description: asOptionalLocalized(row.description),
      cadence,
      eventKey: String(row.event_key ?? 'daily_login') as MissionEventKey,
      targetCount: Number(row.target_count ?? 1),
      xpReward: Number(row.xp_reward ?? 10),
      progress: prog?.progress ?? 0,
      completedAt: prog?.completedAt ?? null,
      claimedAt: prog?.claimedAt ?? null,
    };
  });
}

export async function claimMissionReward(missionId: string): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new MissionActionFailure('offline');

  const { data, error } = await supabase.rpc('claim_mission_reward', { p_mission_id: missionId });
  if (error) throw new MissionActionFailure(mapMissionError(error));
  return Number(data ?? 0);
}
`,
);

writeOut(
  mobile,
  'src/app/missions/index.tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { CheckCircle2, Flame, Gift, Sparkles, Star, Target } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  getMissionProgressPercent,
  getMissionState,
  sortMissionsForDisplay,
  summarizeMissionXp,
  type MissionActionError,
  type MissionCadence,
} from '@/domain/missions/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  claimMissionReward,
  fetchMissionsWithProgress,
  MissionActionFailure,
  recordMissionEvent,
} from '@/services/missions/missionsService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const ERRORS: Record<MissionActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت لاستلام المكافأة.', en: 'Internet connection is required to claim XP.' },
  signed_out: { ar: 'سجل الدخول أولاً لحفظ تقدمك واستلام الـ XP.', en: 'Sign in first to track and claim XP.' },
  not_completed: { ar: 'المهمة لم تكتمل بعد.', en: 'Mission is not completed yet.' },
  already_claimed: { ar: 'تم استلام مكافأة هذه المهمة بالفعل في هذه الفترة.', en: 'Reward already claimed for this period.' },
  not_found: { ar: 'المهمة غير موجودة.', en: 'Mission not found.' },
  unknown: { ar: 'تعذر استلام المكافأة. حاول مرة أخرى.', en: 'Could not claim reward. Try again.' },
};

const TABS: readonly { key: MissionCadence; ar: string; en: string }[] = [
  { key: 'daily', ar: 'يومية', en: 'Daily' },
  { key: 'weekly', ar: 'أسبوعية', en: 'Weekly' },
  { key: 'season', ar: 'الموسم', en: 'Season' },
];

export default function MissionsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [tab, setTab] = useState<MissionCadence>('daily');
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const pingedRef = useRef<string | null>(null);

  const query = useQuery({
    queryKey: ['missions', 'list', userId],
    queryFn: () => fetchMissionsWithProgress(userId),
  });

  // Automatically log daily_login once per session when signed in.
  useEffect(() => {
    if (!userId || pingedRef.current === userId) return;
    pingedRef.current = userId;
    void recordMissionEvent('daily_login').then((bumped) => {
      if (bumped > 0) void qc.invalidateQueries({ queryKey: ['missions', 'list', userId] });
    });
  }, [userId, qc]);

  const allMissions = query.data ?? [];
  const summary = useMemo(() => summarizeMissionXp(allMissions), [allMissions]);
  const visibleMissions = useMemo(
    () => sortMissionsForDisplay(allMissions.filter((m) => m.cadence === tab)),
    [allMissions, tab],
  );

  const handleClaim = async (missionId: string) => {
    if (!userId) {
      router.push('/auth/login' as Href);
      return;
    }
    setClaimingId(missionId);
    try {
      const gained = await claimMissionReward(missionId);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.invalidateQueries({ queryKey: ['missions', 'list'] });
      Alert.alert(
        tx({ ar: 'تم استلام المكافأة!', en: 'XP Claimed!' }),
        tx({ ar: \`حصلت على +\${gained} XP لحسابك في MOBA PRO.\`, en: \`You earned +\${gained} XP on your MOBA PRO profile.\` }),
      );
    } catch (e) {
      const code: MissionActionError = e instanceof MissionActionFailure ? e.code : 'unknown';
      Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'مهام الـ XP والموسم' : 'XP Missions & Season'}
            subtitle={isAr ? 'أنجز المهام اليومية والأسبوعية لرفع مستواك وفتح شارات الموسم' : 'Complete daily & weekly missions to level up your profile'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroTop}>
              <LinearGradient colors={gradients.gold} style={styles.starBadge}>
                <Sparkles size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'تقدم مهام الفترة الحالية' : 'Current Period Progress'}</Text>
                <Text style={styles.heroSub}>
                  {isAr ? 'نقاط XP ترفع مستوى حسابك وشاراتك التجميلية.' : 'Pure XP progression — unlocks profile levels & seasonal badges.'}
                </Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Star size={14} color={colors.goldHighlight} />
                <Text numeric style={styles.kpiVal}>+{summary.claimedXp}</Text>
                <Text style={styles.kpiLbl}>XP</Text>
              </View>
              <View style={styles.kpiBox}>
                <Gift size={14} color={colors.success} />
                <Text numeric style={styles.kpiVal}>{summary.claimableCount}</Text>
                <Text style={styles.kpiLbl}>{isAr ? 'جاهز للاستلام' : 'Claimable'}</Text>
              </View>
              <View style={styles.kpiBox}>
                <Flame size={14} color={colors.primaryHover} />
                <Text numeric style={styles.kpiVal}>{summary.completedCount}/{allMissions.length}</Text>
                <Text style={styles.kpiLbl}>{isAr ? 'مكتمل' : 'Done'}</Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول لحفظ تقدمك واستلام الـ XP' : 'Sign in to earn & claim XP'}
                variant="gold"
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : null}
          </GradientCard>

          {/* Cadence Tabs */}
          <View style={styles.tabRow}>
            {TABS.map((item) => {
              const active = tab === item.key;
              const readyInTab = allMissions.filter(
                (m) => m.cadence === item.key && getMissionState(m) === 'claimable',
              ).length;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {isAr ? item.ar : item.en}
                  </Text>
                  {readyInTab > 0 ? (
                    <View style={styles.dotBadge}>
                      <Text numeric style={styles.dotText}>{readyInTab}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          {query.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : visibleMissions.length === 0 ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Target size={30} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>{isAr ? 'لا توجد مهام في هذا القسم حالياً' : 'No missions in this tab yet'}</Text>
              <Text style={styles.muted}>
                {isAr ? 'سيتم تفعيل مهام جديدة من إدارة MOBA PRO قريباً.' : 'New missions will appear here once published.'}
              </Text>
            </GradientCard>
          ) : (
            visibleMissions.map((m, idx) => {
              const state = getMissionState(m);
              const pct = getMissionProgressPercent(m.progress, m.targetCount);
              const isClaiming = claimingId === m.id;
              return (
                <Animated.View key={m.id} entering={FadeInDown.delay(idx * 45).duration(240)}>
                  <GradientCard contentStyle={styles.missionCard}>
                    <View style={styles.missionHead}>
                      <View style={styles.flex}>
                        <Text style={styles.missionTitle}>{isAr ? m.title.ar : m.title.en}</Text>
                        {m.description ? (
                          <Text style={styles.missionDesc}>{isAr ? m.description.ar : m.description.en}</Text>
                        ) : null}
                      </View>
                      <View style={styles.xpPill}>
                        <Text numeric style={styles.xpText}>+{m.xpReward} XP</Text>
                      </View>
                    </View>

                    <View style={styles.barRow}>
                      <View style={styles.track}>
                        <LinearGradient
                          colors={state === 'claimed' ? [colors.success, colors.success] : gradients.gold}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={[styles.fill, { width: \`\${Math.max(pct, pct > 0 ? 6 : 0)}%\` }]}
                        />
                      </View>
                      <Text numeric style={styles.progText}>
                        {Math.min(m.progress, m.targetCount)} / {m.targetCount}
                      </Text>
                    </View>

                    {state === 'claimable' ? (
                      <GradientButton
                        label={
                          isClaiming
                            ? isAr ? 'جاري الاستلام...' : 'Claiming...'
                            : isAr ? \`استلام +\${m.xpReward} XP\` : \`Collect +\${m.xpReward} XP\`
                        }
                        variant="gold"
                        disabled={isClaiming}
                        onPress={() => void handleClaim(m.id)}
                      />
                    ) : state === 'claimed' ? (
                      <View style={styles.claimedBadge}>
                        <CheckCircle2 size={15} color={colors.success} />
                        <Text style={styles.claimedText}>{isAr ? 'تم استلام المكافأة ✓' : 'Reward Claimed ✓'}</Text>
                      </View>
                    ) : null}
                  </GradientCard>
                </Animated.View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  starBadge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  kpiRow: { flexDirection: 'row', gap: spacing.xs },
  kpiBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.68)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiVal: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  kpiLbl: { color: colors.textSecondary, fontSize: 11, fontWeight: fontWeight.semibold },
  tabRow: { flexDirection: 'row', gap: spacing.xs },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabBtnActive: { backgroundColor: colors.primaryMuted, borderColor: colors.goldHighlight },
  tabText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  tabTextActive: { color: colors.goldHighlight },
  dotBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: colors.goldHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  missionCard: { padding: spacing.lg, gap: spacing.sm },
  missionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  missionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  missionDesc: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  xpPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
  },
  xpText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.chip, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  progText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, minWidth: 42, textAlign: 'right' },
  claimedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.successMuted,
    borderWidth: 1,
    borderColor: colors.success,
  },
  claimedText: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.black },
});
`,
);

// Wire /missions into Mobile _layout.tsx & compete.tsx
const mobLayoutPath = join(mobile, 'src/app/_layout.tsx');
if (existsSync(mobLayoutPath)) {
  const txt = readFileSync(mobLayoutPath, 'utf8');
  if (!txt.includes('name="missions/index"')) {
    writeFileSync(
      mobLayoutPath,
      txt.replace(
        `<Stack.Screen name="lfg/index" options={{ animation: 'slide_from_right' }} />`,
        `<Stack.Screen name="lfg/index" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="missions/index" options={{ animation: 'slide_from_right' }} />`,
      ),
      'utf8',
    );
    console.log('[ok] apps/mobile/src/app/_layout.tsx updated');
  }
}

const competePath = join(mobile, 'src/app/(tabs)/compete.tsx');
if (existsSync(competePath)) {
  const txt = readFileSync(competePath, 'utf8');
  if (!txt.includes("'/missions'")) {
    const updated = txt.replace(
      /(onPress=\{\(\) => router\.push\('\/lfg' as Href\)\}\s*\/>)/,
      `$1
            <GradientButton
              label={isAr ? 'مهام الـ XP والموسم' : 'XP Missions & Season'}
              variant="primary"
              onPress={() => router.push('/missions' as Href)}
            />`,
    );
    writeFileSync(competePath, updated, 'utf8');
    console.log('[ok] apps/mobile/src/app/(tabs)/compete.tsx updated');
  }
}

console.log('\n=== [1/2] Testing & Typechecking Admin ===');
execSync('npm --prefix apps/admin test', { stdio: 'inherit' });
execSync('npm --prefix apps/admin run typecheck', { stdio: 'inherit' });

console.log('\n=== [2/2] Testing & Typechecking Mobile ===');
execSync('npm --prefix apps/mobile test', { stdio: 'inherit' });
execSync('npm --prefix apps/mobile run typecheck', { stdio: 'inherit' });

console.log('\nTASK 3 COMPLETE! Admin + Mobile XP Missions & Season Progression are green.');