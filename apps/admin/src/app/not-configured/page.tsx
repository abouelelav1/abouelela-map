import type { Metadata } from 'next';
import { Settings2 } from 'lucide-react';
import { redirect } from 'next/navigation';

import { LanguageSwitch } from '@/components/LanguageSwitch';
import { BrandMark, Card, CenteredPage, Notice } from '@/components/ui';
import { ROUTES } from '@/lib/auth/access';
import { readSupabaseConfig } from '@/lib/env';
import { getI18n } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.notConfigured.title };
}

export default async function NotConfiguredPage() {
  const env = readSupabaseConfig();
  if (env.ok) redirect(ROUTES.home);
  const { t, locale } = await getI18n();

  return (
    <CenteredPage>
      <div className="flex items-center justify-between">
        <BrandMark size={44} />
        <LanguageSwitch locale={locale} label={t.shell.language} />
      </div>
      <Card>
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10">
          <Settings2 aria-hidden className="size-6 text-gold-hi" />
        </div>
        <h1 className="text-2xl font-extrabold">{t.notConfigured.title}</h1>
        <p className="mb-5 mt-2 text-sm text-muted">{t.notConfigured.body}</p>
        <Notice tone={env.problem === 'service_role_key' ? 'danger' : 'info'}>{t.notConfigured.problems[env.problem]}</Notice>
        <h2 className="mb-2 mt-6 text-sm font-bold text-gold-hi">{t.notConfigured.stepsTitle}</h2>
        <ol className="list-decimal space-y-1.5 ps-5 text-sm text-muted marker:font-display marker:text-gold">
          {t.notConfigured.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Card>
    </CenteredPage>
  );
}
