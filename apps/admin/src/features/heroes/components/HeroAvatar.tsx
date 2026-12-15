import type { HeroRole } from '@abouelela/shared';

import { cx } from '@/components/ui';

/**
 * Monogram avatar. The admin deliberately does not load remote hero art (rights are cleared
 * per image, and the console should not fetch arbitrary URLs); the colour follows the main role.
 */
const ROLE_GRADIENT: Record<HeroRole, string> = {
  tank: 'from-sky-500/70 to-sky-900/60',
  fighter: 'from-orange-500/70 to-orange-900/60',
  assassin: 'from-rose-500/70 to-rose-900/60',
  mage: 'from-violet-500/70 to-violet-900/60',
  marksman: 'from-amber-400/70 to-amber-800/60',
  support: 'from-emerald-500/70 to-emerald-900/60',
};

export function HeroAvatar({ name, role, size = 'md' }: { name: string; role: HeroRole | undefined; size?: 'md' | 'lg' }) {
  const initials = name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden
      className={cx(
        'ltr-term inline-flex shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-gradient-to-br font-display font-bold text-ink shadow-[0_0_18px_-8px_rgb(124_58_237/0.9)]',
        ROLE_GRADIENT[role ?? 'mage'],
        size === 'lg' ? 'size-16 text-2xl' : 'size-10 text-sm',
      )}
    >
      {initials || '?'}
    </span>
  );
}
