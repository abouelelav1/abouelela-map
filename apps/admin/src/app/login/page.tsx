import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';

import { LanguageSwitch } from '@/components/LanguageSwitch';
import { BrandMark, Card, CenteredPage } from '@/components/ui';
import { safeNextPath } from '@/lib/auth/access';
import { getI18n } from '@/lib/i18n/server';

import { LoginForm } from './LoginForm';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.login.submit };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { t, locale } = await getI18n();
  const { next } = await searchParams;

  return (
    <CenteredPage>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark size={48} priority />
          <div>
            <p className="font-display text-lg font-bold tracking-wide">{t.app.name}</p>
            <p className="text-xs text-muted">{t.app.console}</p>
          </div>
        </div>
        <LanguageSwitch locale={locale} label={t.shell.language} />
      </div>

      <Card>
        <h1 className="text-2xl font-extrabold">{t.login.title}</h1>
        <p className="mb-6 mt-1 text-sm text-muted">{t.login.subtitle}</p>
        <LoginForm t={t.login} next={safeNextPath(next)} />
      </Card>

      <p className="flex items-start gap-2 text-xs text-muted">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
        {t.login.notice}
      </p>
      <p className="text-center text-[11px] text-faint">{t.app.disclaimer}</p>
    </CenteredPage>
  );
}
