import { LayoutDashboard } from 'lucide-react';
import Link from 'next/link';

import { LanguageSwitch } from '@/components/LanguageSwitch';
import { SignOutButton } from '@/components/SignOutButton';
import { BrandMark, RoleBadge } from '@/components/ui';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';

/**
 * Admin shell. `requireAdmin()` re-validates the session and the `admin_roles` row on the server
 * for every request, independent of the proxy. Only finished sections are listed in the menu
 * (unfinished ones stay hidden until they ship).
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireAdmin();
  const { t, locale } = await getI18n();

  const nav = [{ href: '/', label: t.shell.overview, icon: LayoutDashboard }];

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="border-line bg-surface-deep/70 backdrop-blur lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:border-e">
        <div className="flex items-center gap-3 px-5 py-5">
          <BrandMark size={40} />
          <div className="min-w-0">
            <p className="truncate font-display text-base font-bold tracking-wide">{t.app.name}</p>
            <p className="text-xs text-muted">{t.app.console}</p>
          </div>
        </div>
        <nav aria-label={t.shell.menu} className="px-3 pb-4">
          <ul className="flex gap-1 lg:flex-col">
            {nav.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current="page"
                  className="flex items-center gap-3 rounded-xl border border-primary/50 bg-primary/15 px-3 py-2.5 text-sm font-bold text-ink"
                >
                  <Icon aria-hidden className="size-4 text-violet-300" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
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
