import Image from 'next/image';
import type { ComponentProps, ReactNode } from 'react';

import type { AdminRole } from '@/lib/auth/roles';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/** ABOUELELA MAP emblem (app-icon.jpg, synced from the mobile app by scripts/sync-brand.mjs). */
export function BrandMark({ size = 40, priority = false }: { size?: number; priority?: boolean }) {
  return (
    <Image
      src="/brand/app-icon.jpg"
      alt="ABOUELELA MAP"
      width={size}
      height={size}
      priority={priority}
      className="rounded-xl border border-primary/40 shadow-[0_0_24px_-6px_rgb(124_58_237/0.8)]"
    />
  );
}

export function Card({ className, children, glow = true }: { className?: string; children: ReactNode; glow?: boolean }) {
  return <section className={cx(glow ? 'card' : 'card-plain', 'p-6', className)}>{children}</section>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-ink">
      <span aria-hidden className="h-5 w-1 rounded-full bg-gradient-to-b from-gold-hi to-gold" />
      {children}
    </h2>
  );
}

type ButtonVariant = 'primary' | 'gold' | 'ghost';

const BUTTON: Record<ButtonVariant, string> = {
  primary: 'bg-gradient-to-br from-primary-hover to-primary text-ink shadow-[0_8px_24px_-10px_rgb(124_58_237/0.9)] hover:brightness-110',
  gold: 'bg-gradient-to-br from-gold-hi to-gold text-obsidian shadow-[0_8px_24px_-12px_rgb(245_158_11/0.9)] hover:brightness-105',
  ghost: 'border border-line bg-surface/60 text-ink hover:border-primary/60 hover:bg-surface',
};

export function Button({ variant = 'primary', className, ...props }: ComponentProps<'button'> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      className={cx(
        'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition',
        'disabled:cursor-not-allowed disabled:opacity-60',
        BUTTON[variant],
        className,
      )}
    />
  );
}

export function RoleBadge({ role, label }: { role: AdminRole; label: string }) {
  const tone = role === 'super_admin' ? 'border-gold/60 bg-gold/10 text-gold-hi' : 'border-primary/60 bg-primary/15 text-violet-200';
  return <span className={cx('inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold', tone)}>{label}</span>;
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'danger' | 'success'; children: ReactNode }) {
  const tones = {
    info: 'border-primary/40 bg-primary/10 text-violet-100',
    danger: 'border-danger/50 bg-danger/10 text-red-100',
    success: 'border-success/50 bg-success/10 text-emerald-100',
  } as const;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('rounded-xl border px-4 py-3 text-sm', tones[tone])}>
      {children}
    </div>
  );
}

/** Full-height centred column for the sign-in, no-access and setup screens. */
export function CenteredPage({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-12">{children}</main>;
}
