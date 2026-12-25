import { CheckCircle2, CircleAlert, Gamepad2, Lock, Plus, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

import { Card, RoleBadge, SectionTitle } from '@/components/ui';
import { EmptyState } from '@/components/states';
import { AuditList } from '@/features/audit/components/AuditList';
import { actorNames, countAuditSince, recentAudit } from '@/features/audit/repository';
import { OpsAlerts } from '@/features/ops/OpsAlerts';
import { heroStats } from '@/features/heroes/domain/heroList';
import { listHeroes } from '@/features/heroes/repository';
import { CAPABILITIES, can } from '@/lib/auth/roles';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type PatchState = { kind: 'ok'; id: string; name: string; releasedAt: string } | { kind: 'none' } | { kind: 'error' };

async function loadCurrentPatch(locale: 'ar' | 'en'): Promise<PatchState> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { kind: 'error' };
  const { data, error } = await supabase.from('game_versions').select('id, name, released_at').eq('is_current', true).maybeSingle();
  if (error) return { kind: 'error' };
  if (!data) return { kind: 'none' };
  const name = (data.name as Record<string, string> | null)?.[locale] ?? data.id;
  return { kind: 'ok', id: data.id as string, name, releasedAt: data.released_at as string };
}

export default async function OverviewPage() {
  const { user, role } = await requireAdmin();
  const { t, locale } = await getI18n();
  const supabase = await createSupabaseServerClient();
  const [patch, heroes, recent, changes] = await Promise.all([
    loadCurrentPatch(locale),
    supabase ? listHeroes(supabase) : null,
    supabase ? recentAudit(supabase, 6) : null,
    supabase ? countAuditSince(supabase, new Date(Date.now() - 24 * 60 * 60 * 1000)) : null,
  ]);
  const stats = heroes?.ok ? heroStats(heroes.data) : null;
  const actors = supabase && recent?.ok ? await actorNames(supabase, recent.data.map((e) => e.actorId)) : new Map<string, string>();
  // Latin digits in both languages so numbers render in Rajdhani (design rule), as in the mobile app.
  const dateFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const lastSignIn = user.last_sign_in_at ? dateFormat.format(new Date(user.last_sign_in_at)) : t.common.never;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">{t.overview.welcome}</p>
        <h1 className="text-3xl font-extrabold">{t.shell.overview}</h1>
      </div>

      <OpsAlerts isAr={locale === 'ar'} />

      <section aria-labelledby="content-stats" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="content-stats" className="text-sm font-bold text-muted">{t.overview.content}</h2>
          <div className="flex gap-2">
            <Link href="/heroes" className="inline-flex h-9 items-center rounded-lg border border-line bg-surface/60 px-3 text-xs font-bold hover:border-primary/60">
              {t.overview.manageHeroes}
            </Link>
            <Link href="/heroes/new" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-br from-primary-hover to-primary px-3 text-xs font-bold">
              <Plus aria-hidden className="size-3.5" />
              {t.overview.newHero}
            </Link>
          </div>
        </div>
        {stats ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label={t.overview.statLive} value={stats.published} href="/heroes?status=published" tone="success" />
            <Stat label={t.overview.statDrafts} value={stats.draft} href="/heroes?status=draft" tone="gold" />
            <Stat label={t.overview.statMissingSkills} value={stats.missingSkills} href="/heroes?incomplete=1" tone={stats.missingSkills ? 'gold' : 'neutral'} />
            <Stat label={t.overview.statDeleted} value={stats.deleted} href="/heroes?status=deleted" tone="neutral" />
            <Stat label={t.overview.statChanges} value={changes?.ok ? changes.data : null} href="/audit" tone="purple" className="col-span-2 md:col-span-1" />
          </div>
        ) : (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-red-100">{t.overview.statsError}</p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <SectionTitle>{t.overview.account}</SectionTitle>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-faint">{t.overview.email}</dt>
              <dd className="ltr-term break-all font-semibold">{user.email}</dd>
            </div>
            <div>
              <dt className="mb-1 text-xs text-faint">{t.overview.role}</dt>
              <dd>
                <RoleBadge role={role} label={t.roles[role]} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-faint">{t.overview.lastSignIn}</dt>
              <dd className="font-display text-base font-semibold">{lastSignIn}</dd>
            </div>
          </dl>
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle>{t.overview.permissions}</SectionTitle>
          <ul className="grid gap-2 sm:grid-cols-2">
            {CAPABILITIES.map((capability) => {
              const allowed = can(role, capability);
              return (
                <li
                  key={capability}
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${allowed ? 'border-success/30 bg-success/5' : 'border-line bg-obsidian/40 text-faint'}`}
                >
                  {allowed ? (
                    <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                  ) : (
                    <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
                  )}
                  {t.capabilities[capability]}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card glow={false}>
        <SectionTitle>{t.overview.connection}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/5 px-4 py-3">
            <ShieldCheck aria-hidden className="size-5 text-success" />
            <span className="text-sm font-semibold">{t.overview.connected}</span>
          </div>
          {patch.kind === 'ok' ? (
            <div className="flex items-center gap-3 rounded-xl border border-gold/40 bg-gold/5 px-4 py-3">
              <Gamepad2 aria-hidden className="size-5 text-gold-hi" />
              <span className="text-sm">
                {t.overview.currentPatch}: <span className="font-display text-base font-bold text-gold-hi">{patch.id}</span>
                <span className="text-muted"> · {patch.name}</span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm text-muted">
              <CircleAlert aria-hidden className="size-5 text-gold" />
              {patch.kind === 'none' ? t.overview.noPatch : t.overview.dbError}
            </div>
          )}
        </div>
        <p className="mt-4 text-xs text-faint">{t.overview.rls}</p>
      </Card>

      <section aria-labelledby="recent-activity" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="recent-activity" className="text-base font-bold">{t.overview.recentActivity}</h2>
          <Link href="/audit" className="text-xs font-bold text-violet-300 hover:underline">
            {t.overview.viewAudit}
          </Link>
        </div>
        {!recent || !recent.ok ? (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-red-100">{t.audit.loadError}</p>
        ) : recent.data.length === 0 ? (
          <EmptyState title={t.audit.emptyTitle} body={t.audit.emptyBody} />
        ) : (
          <AuditList entries={recent.data} actors={actors} currentUserId={user.id} t={t.audit} locale={locale} />
        )}
      </section>
    </div>
  );
}

const STAT_TONES = {
  success: 'border-success/40 text-emerald-300',
  gold: 'border-gold/40 text-gold-hi',
  purple: 'border-primary/50 text-violet-300',
  neutral: 'border-line text-ink',
} as const;

function Stat({ label, value, href, tone, className = '' }: { label: string; value: number | null; href: string; tone: keyof typeof STAT_TONES; className?: string }) {
  return (
    <Link href={href} className={`card-plain flex flex-col gap-1 px-4 py-3 transition hover:border-primary/60 ${STAT_TONES[tone].split(' ')[0]} ${className}`}>
      <span className={`font-display text-3xl font-bold ${STAT_TONES[tone].split(' ')[1]}`}>{value ?? '—'}</span>
      <span className="text-xs text-muted">{label}</span>
    </Link>
  );
}
