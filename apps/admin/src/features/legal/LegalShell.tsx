import { LEGAL_VERSION } from '@abouelela/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { BrandMark } from '@/components/ui';
import { dirFor, type Locale } from '@/lib/i18n';

import { CONTACT_EMAIL, contactLabel } from './content';

const PAGES = [
  { path: 'privacy', ar: 'سياسة الخصوصية', en: 'Privacy policy' },
  { path: 'terms', ar: 'شروط الاستخدام', en: 'Terms of use' },
  { path: 'delete-account', ar: 'مسح الحساب', en: 'Delete account' },
] as const;

/** Frame of the public pages. The language comes from `?lang=`, so the app can open its own. */
export function LegalShell({ locale, path, title, children }: { locale: Locale; path: (typeof PAGES)[number]['path']; title: string; children: ReactNode }) {
  const other: Locale = locale === 'ar' ? 'en' : 'ar';
  return (
    <main dir={dirFor(locale)} lang={locale} className="mx-auto w-full max-w-2xl space-y-6 px-5 py-10">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandMark size={44} priority />
          <p className="font-display text-lg font-bold tracking-wide">MOBA PRO</p>
        </div>
        <Link href={`/legal/${path}?lang=${other}`} className="text-sm font-bold text-violet-300">{other === 'ar' ? 'العربية' : 'English'}</Link>
      </header>
      <nav className="flex flex-wrap gap-4 text-sm">
        {PAGES.map((p) => (
          <Link key={p.path} href={`/legal/${p.path}?lang=${locale}`} aria-current={p.path === path ? 'page' : undefined} className={p.path === path ? 'font-bold text-ink' : 'text-muted hover:text-ink'}>
            {p[locale]}
          </Link>
        ))}
      </nav>
      <div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <p className="mt-1 text-xs text-muted">{locale === 'ar' ? 'آخر تحديث' : 'Last updated'}: <span dir="ltr">{LEGAL_VERSION}</span></p>
      </div>
      {children}
      <footer className="border-t border-line pt-4 text-sm text-muted">{contactLabel(locale)} <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className="font-bold text-violet-300">{CONTACT_EMAIL}</a></footer>
    </main>
  );
}
