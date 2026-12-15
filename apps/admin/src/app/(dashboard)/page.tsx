import { CheckCircle2, CircleAlert, Gamepad2, Lock, ShieldCheck } from 'lucide-react';

import { Card, RoleBadge, SectionTitle } from '@/components/ui';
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
  const patch = await loadCurrentPatch(locale);
  // Latin digits in both languages so numbers render in Rajdhani (design rule), as in the mobile app.
  const dateFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const lastSignIn = user.last_sign_in_at ? dateFormat.format(new Date(user.last_sign_in_at)) : t.common.never;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">{t.overview.welcome}</p>
        <h1 className="text-3xl font-extrabold">{t.shell.overview}</h1>
      </div>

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
    </div>
  );
}
