import type { Metadata } from 'next';
import { ShieldAlert } from 'lucide-react';
import { redirect } from 'next/navigation';

import { LanguageSwitch } from '@/components/LanguageSwitch';
import { SignOutButton } from '@/components/SignOutButton';
import { BrandMark, Card, CenteredPage } from '@/components/ui';
import { ROUTES } from '@/lib/auth/access';
import { getSessionState } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.noAccess.title };
}

export default async function NoAccessPage() {
  const { t, locale } = await getI18n();
  const state = await getSessionState();
  if (state.status === 'admin') redirect(ROUTES.home);
  if (state.status === 'signed_out') redirect(ROUTES.login);
  if (state.status === 'not_configured') redirect(ROUTES.notConfigured);

  return (
    <CenteredPage>
      <div className="flex items-center justify-between">
        <BrandMark size={44} />
        <LanguageSwitch locale={locale} label={t.shell.language} />
      </div>
      <Card>
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-danger/40 bg-danger/10">
          <ShieldAlert aria-hidden className="size-6 text-danger" />
        </div>
        <h1 className="text-2xl font-extrabold">{t.noAccess.title}</h1>
        <p className="mt-2 text-sm text-muted">{t.noAccess.body}</p>
        <p className="mt-5 text-xs text-faint">
          {t.noAccess.signedInAs} <span className="ltr-term font-semibold text-ink">{state.user.email}</span>
        </p>
        <div className="mt-6">
          <SignOutButton label={t.noAccess.signOut} />
        </div>
      </Card>
    </CenteredPage>
  );
}
