import { Languages } from 'lucide-react';

import { setLocale } from '@/lib/i18n/actions';
import type { Locale } from '@/lib/i18n';

/** Server-action form: works without client JavaScript and persists in an http-only cookie. */
export function LanguageSwitch({ locale, label }: { locale: Locale; label: string }) {
  return (
    <form action={setLocale}>
      <input type="hidden" name="locale" value={locale === 'ar' ? 'en' : 'ar'} />
      <button
        type="submit"
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface/60 px-3 text-xs font-semibold text-muted transition hover:border-primary/60 hover:text-ink"
      >
        <Languages aria-hidden className="size-4" />
        {label}
      </button>
    </form>
  );
}
