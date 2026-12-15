'use client';

import { Upload } from 'lucide-react';
import { useActionState } from 'react';

import { FieldShell, LocalizedField, TextArea } from '@/components/form';
import { Banner, Pill } from '@/components/states';
import type { Dictionary } from '@/lib/i18n';

import { importAndPublishSnapshotAction, type SnapshotImportState } from '../actions';

export interface SnapshotFormText {
  snapshots: Dictionary['snapshots'];
  forms: Dictionary['forms'];
  dbErrors: Dictionary['dbErrors'];
}

const INITIAL_STATE: SnapshotImportState = {
  status: 'idle',
  issues: [],
  dbError: null,
  published: null,
  nonce: 0,
};

export function SnapshotImportForm({ t }: { t: SnapshotFormText }) {
  const [state, action, pending] = useActionState(importAndPublishSnapshotAction, INITIAL_STATE);
  const m = t.forms.errors;
  const langs = { arabic: t.forms.arabic, english: t.forms.english };

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.status === 'published' && state.published ? (
        <Banner tone="success">
          <p className="font-bold">{t.snapshots.publishedSuccess}</p>
          <p className="mt-1 text-xs">
            {t.snapshots.publishedVersion}: <strong className="font-mono">v{state.published.version}</strong> · {t.snapshots.publishedChecksum}:{' '}
            <code className="ltr-term font-mono">{state.published.checksum.slice(0, 16)}…</code>
          </p>
        </Banner>
      ) : null}

      {state.status === 'error' && state.dbError ? <Banner tone="danger">{t.dbErrors[state.dbError]}</Banner> : null}

      {state.status === 'invalid' && state.issues.length > 0 ? (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-danger/50 bg-danger/10 p-4 text-sm text-red-100">
          <p className="font-bold">{t.snapshots.validationFailed}</p>
          <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto text-xs">
            {state.issues.map((issue, idx) => (
              <li key={idx} className="flex flex-wrap items-center gap-2 rounded-lg border border-danger/30 bg-obsidian/60 px-2.5 py-1.5">
                <Pill tone="gold">{t.snapshots.issueSources[issue.source]}</Pill>
                <code className="ltr-term font-mono text-red-200">{issue.path}</code>
                <span className="text-ink">{issue.message}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <FieldShell label={t.snapshots.uploadLabel} optionalLabel={t.forms.optional} messages={m} htmlFor="dataset_file">
        <input
          id="dataset_file"
          name="dataset_file"
          type="file"
          accept=".json,application/json"
          className="block w-full rounded-xl border border-line bg-obsidian/80 px-3.5 py-2.5 text-sm text-ink file:me-3 file:rounded-lg file:border-0 file:bg-primary/20 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-violet-200 hover:file:bg-primary/30"
        />
      </FieldShell>

      <FieldShell label={t.snapshots.pasteLabel} optionalLabel={t.forms.optional} messages={m} htmlFor="dataset_json">
        <TextArea
          id="dataset_json"
          name="dataset_json"
          dir="ltr"
          rows={8}
          placeholder={t.snapshots.pastePlaceholder}
          className="font-mono text-xs"
        />
      </FieldShell>

      <LocalizedField
        name="changelog"
        label={`${t.snapshots.changelogLabel} (${t.forms.optional})`}
        values={{ en: '', ar: '' }}
        errorKey="changelog"
        messages={m}
        labels={langs}
        maxLength={300}
      />

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-gold-hi to-gold px-6 text-sm font-bold text-obsidian transition hover:brightness-105 disabled:cursor-wait disabled:opacity-60"
        >
          <Upload aria-hidden className="size-4" />
          {pending ? t.snapshots.publishing : t.snapshots.publishButton}
        </button>
      </div>
    </form>
  );
}
