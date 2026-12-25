import { Suspense } from 'react';

import { Breadcrumb } from '@/components/Breadcrumb';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { Sidebar } from '@/components/NavLinks';
import { ServerStatus } from '@/components/ServerStatus';
import { SignOutButton } from '@/components/SignOutButton';
import { BrandMark, RoleBadge } from '@/components/ui';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import pkg from '../../../package.json';

/** The admin's own unread notifications. It has its own Suspense, so no page waits for it. */
async function UnreadBadge({ userId }: { userId: string }) {
  const db = await createSupabaseServerClient();
  const { count } = db ? await db.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('read_at', null) : { count: 0 };
  return count ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-elevated px-1.5 text-[11px] font-bold text-ink">{count > 99 ? '99+' : count}</span> : null;
}

/**
 * Admin shell. `requireAdmin()` re-validates the session and the `admin_roles` row on the server
 * for every request, independent of the proxy.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [{ user, role }, { t, locale }] = await Promise.all([requireAdmin(), getI18n()]);
  const isAr = locale === 'ar';
  const email = user.email ?? '';

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Sidebar
        isAr={isAr}
        labels={t.nav}
        menuLabel={t.shell.menu}
        brand={
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size={40} />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold leading-tight tracking-wide">{t.app.name}</p>
              <p className="text-xs text-muted">{t.app.console}</p>
            </div>
          </div>
        }
        badges={{ notifications: <Suspense fallback={null}><UnreadBadge userId={user.id} /></Suspense> }}
        footer={<ServerStatus isAr={isAr} version={pkg.version} />}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 lg:px-7">
          <Breadcrumb labels={t.nav} home={t.app.console} isAr={isAr} />
          <div className="flex items-center gap-2">
            <SignOutButton label={t.shell.signOut} compact />
            <LanguageSwitch locale={locale} label={t.shell.language} />
            <div className="hidden items-center gap-2.5 ps-1 sm:flex">
              <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-primary/25 font-display text-base font-bold text-violet-200">{(email[0] ?? '?').toUpperCase()}</span>
              <div className="flex min-w-0 flex-col items-end">
                <RoleBadge role={role} label={t.roles[role]} />
                <span className="ltr-term max-w-48 truncate text-xs text-muted">{email}</span>
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-5 py-6 lg:px-7">{children}</main>
        <footer className="px-5 pb-5 text-center text-[11px] text-faint lg:px-7">{t.app.disclaimer}</footer>
      </div>
    </div>
  );
}
