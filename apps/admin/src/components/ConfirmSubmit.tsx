'use client';

import { useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

import { cx } from './ui';

/**
 * Two-step submit for destructive actions: the first click asks, the second submits.
 * Must sit inside the <form> it submits.
 */
export function ConfirmSubmit({
  label,
  question,
  confirmLabel,
  cancelLabel,
  icon,
  tone = 'danger',
}: {
  label: string;
  question: string;
  confirmLabel: string;
  cancelLabel: string;
  icon?: ReactNode;
  tone?: 'danger' | 'neutral';
}) {
  const [asking, setAsking] = useState(false);
  const { pending } = useFormStatus();
  const base = 'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition disabled:opacity-60';
  const danger = tone === 'danger' ? 'border border-danger/50 bg-danger/10 text-red-100 hover:bg-danger/20' : 'border border-line bg-surface/60 hover:border-primary/60';

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={cx(base, danger)}>
        {icon}
        {label}
      </button>
    );
  }
  return (
    <span role="alertdialog" aria-label={question} className="flex flex-wrap items-center gap-2 rounded-xl border border-danger/40 bg-danger/5 p-2">
      <span className="max-w-xs px-1 text-xs text-red-100">{question}</span>
      <button type="submit" disabled={pending} className={cx(base, 'h-9 bg-danger text-ink hover:brightness-110')}>
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className={cx(base, 'h-9 border border-line bg-surface/60')}>
        {cancelLabel}
      </button>
    </span>
  );
}

/** Submit button that reflects the pending state of its form. */
export function SubmitButton({ children, pendingLabel, className, variant = 'primary' }: { children: ReactNode; pendingLabel: string; className?: string; variant?: 'primary' | 'ghost' | 'gold' }) {
  const { pending } = useFormStatus();
  const variants = {
    primary: 'bg-gradient-to-br from-primary-hover to-primary text-ink shadow-[0_8px_24px_-10px_rgb(124_58_237/0.9)] hover:brightness-110',
    gold: 'bg-gradient-to-br from-gold-hi to-gold text-obsidian hover:brightness-105',
    ghost: 'border border-line bg-surface/60 text-ink hover:border-primary/60',
  } as const;
  return (
    <button type="submit" disabled={pending} className={cx('inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition disabled:cursor-wait disabled:opacity-60', variants[variant], className)}>
      {pending ? pendingLabel : children}
    </button>
  );
}
