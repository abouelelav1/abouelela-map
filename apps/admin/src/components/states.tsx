import { CircleAlert, CircleCheck, Inbox, RotateCcw, SearchX } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { cx } from './ui';

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1 text-sm text-muted">{eyebrow}</div> : null}
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ title, body, action, variant = 'empty' }: { title: string; body?: string; action?: ReactNode; variant?: 'empty' | 'search' }) {
  const Icon = variant === 'search' ? SearchX : Inbox;
  return (
    <div className="card-plain flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10">
        <Icon aria-hidden className="size-7 text-violet-300" />
      </div>
      <h2 className="text-lg font-bold">{title}</h2>
      {body ? <p className="max-w-md text-sm text-muted">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** Server-side load failure: explains, keeps the page frame, offers a reload of the same URL. */
export function ErrorState({ title, body, retryHref, retryLabel }: { title: string; body: string; retryHref: string; retryLabel: string }) {
  return (
    <div role="alert" className="card-plain flex flex-col items-start gap-3 border-danger/40 p-6">
      <div className="flex items-center gap-3">
        <CircleAlert aria-hidden className="size-6 text-danger" />
        <h2 className="text-lg font-bold">{title}</h2>
      </div>
      <p className="text-sm text-muted">{body}</p>
      <Link href={retryHref} prefetch={false} className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface/60 px-4 text-sm font-bold hover:border-primary/60">
        <RotateCcw aria-hidden className="size-4" />
        {retryLabel}
      </Link>
    </div>
  );
}

export function Banner({ tone, children }: { tone: 'success' | 'warning' | 'danger' | 'info'; children: ReactNode }) {
  const tones = {
    success: 'border-success/50 bg-success/10 text-emerald-100',
    warning: 'border-gold/50 bg-gold/10 text-amber-100',
    danger: 'border-danger/50 bg-danger/10 text-red-100',
    info: 'border-primary/40 bg-primary/10 text-violet-100',
  } as const;
  const Icon = tone === 'success' ? CircleCheck : CircleAlert;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', tones[tone])}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export type HeroStatusTone = 'published' | 'draft' | 'deleted';

export function StatusBadge({ status, label }: { status: HeroStatusTone; label: string }) {
  const tone = {
    published: 'border-success/50 bg-success/10 text-emerald-200',
    draft: 'border-gold/50 bg-gold/10 text-amber-200',
    deleted: 'border-danger/50 bg-danger/10 text-red-200',
  }[status];
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold', tone)}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'gold' | 'purple' }) {
  const tones = {
    neutral: 'border-line bg-surface/70 text-muted',
    gold: 'border-gold/50 bg-gold/10 text-gold-hi',
    purple: 'border-primary/50 bg-primary/15 text-violet-200',
  } as const;
  return <span className={cx('ltr-term inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold', tones[tone])}>{children}</span>;
}

export function Pagination({
  page,
  pages,
  hrefFor,
  labels,
}: {
  page: number;
  pages: number;
  hrefFor: (page: number) => string;
  labels: { page: string; of: string; previous: string; next: string };
}) {
  if (pages <= 1) return null;
  const link = 'inline-flex h-9 items-center rounded-lg border border-line bg-surface/60 px-3 text-xs font-bold hover:border-primary/60';
  const disabled = 'inline-flex h-9 items-center rounded-lg border border-line/50 px-3 text-xs font-bold text-faint';
  return (
    <nav aria-label={labels.page} className="flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link className={link} href={hrefFor(page - 1)}>
          {labels.previous}
        </Link>
      ) : (
        <span className={disabled}>{labels.previous}</span>
      )}
      <span className="text-xs text-muted">
        {labels.page} <span className="font-display text-sm font-bold text-ink">{page}</span> {labels.of}{' '}
        <span className="font-display text-sm font-bold text-ink">{pages}</span>
      </span>
      {page < pages ? (
        <Link className={link} href={hrefFor(page + 1)}>
          {labels.next}
        </Link>
      ) : (
        <span className={disabled}>{labels.next}</span>
      )}
    </nav>
  );
}
