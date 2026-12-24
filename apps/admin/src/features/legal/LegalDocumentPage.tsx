import type { Locale } from '@/lib/i18n';

import { LEGAL } from './content';
import { LegalShell } from './LegalShell';

export function LegalDocumentPage({ kind, locale }: { kind: 'privacy' | 'terms'; locale: Locale }) {
  const doc = LEGAL[kind][locale];
  return (
    <LegalShell locale={locale} path={kind} title={doc.title}>
      <p className="leading-7 text-ink">{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.title} className="space-y-2">
          <h2 className="text-lg font-bold text-ink">{s.title}</h2>
          <ul className="list-disc space-y-1.5 ps-5 leading-7 text-muted">
            {s.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </LegalShell>
  );
}
