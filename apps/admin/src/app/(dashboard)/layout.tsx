import { LanguageSwitch } from '@/components/LanguageSwitch';
import { NavLinks } from '@/components/NavLinks';
import { SignOutButton } from '@/components/SignOutButton';
import { BrandMark, RoleBadge } from '@/components/ui';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';

/**
 * Admin shell. `requireAdmin()` re-validates the session and the `admin_roles` row on the server
 * for every request, independent of the proxy.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireAdmin();
  const { t, locale } = await getI18n();

  const nav = [
    { key: 'overview' as const, href: '/', label: t.nav.overview },
    { key: 'users' as const, href: '/users', label: t.nav.users },
    { key: 'official' as const, href: '/official', label: t.nav.official },
    { key: 'heroes' as const, href: '/heroes', label: t.nav.heroes },
    { key: 'items' as const, href: '/items', label: t.nav.items },
    { key: 'counters' as const, href: '/counters', label: t.nav.counters },
    { key: 'builds' as const, href: '/builds', label: t.nav.builds },
    { key: 'snapshots' as const, href: '/snapshots', label: t.nav.snapshots },
    { key: 'verifications' as const, href: '/verifications', label: t.nav.verifications },
    { key: 'tournaments' as const, href: '/tournaments', label: t.nav.tournaments },
    { key: 'missions' as const, href: '/missions', label: t.nav.missions },
    { key: 'achievements' as const, href: '/achievements', label: t.nav.achievements },
    { key: 'shop' as const, href: '/shop', label: t.nav.shop },
    { key: 'analytics' as const, href: '/analytics', label: t.nav.analytics },
    { key: 'community' as const, href: '/community', label: t.nav.community },
    { key: 'arcade' as const, href: '/arcade', label: t.nav.arcade },
    { key: 'reports' as const, href: '/reports', label: t.nav.reports },
    { key: 'support' as const, href: '/support', label: t.nav.support },
    { key: 'notifications' as const, href: '/notifications', label: t.nav.notifications },
    { key: 'payments' as const, href: '/payments', label: t.nav.payments },
    { key: 'audit' as const, href: '/audit', label: t.nav.audit },
  ];

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="border-line bg-surface-deep/70 backdrop-blur lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:flex-col lg:shrink-0 lg:border-e">
        <div className="flex items-center gap-3 px-5 py-5">
          <BrandMark size={40} />
          <div className="min-w-0">
            <p className="truncate font-display text-base font-bold tracking-wide">{t.app.name}</p>
            <p className="text-xs text-muted">{t.app.console}</p>
          </div>
        </div>
        <NavLinks items={nav} label={t.shell.menu} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-end gap-3 border-b border-line px-5 py-3 lg:px-8">
          <span className="ltr-term hidden truncate text-xs text-muted sm:inline">{user.email}</span>
          <RoleBadge role={role} label={t.roles[role]} />
          <LanguageSwitch locale={locale} label={t.shell.language} />
          <SignOutButton label={t.shell.signOut} compact />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 lg:px-8">{children}</main>
        <footer className="px-5 pb-6 text-center text-[11px] text-faint lg:px-8">{t.app.disclaimer}</footer>
      </div>
    </div>
  );
}
