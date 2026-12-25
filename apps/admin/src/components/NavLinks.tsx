'use client';

import { Award, Flag, Clapperboard, Gamepad2, ShoppingBag, RefreshCw, Users, BadgeCheck, ChartColumn, Bell, MessageSquare, Target, Trophy, CreditCard, Crosshair, Database, History, Layers, LayoutDashboard, Shield, Swords } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cx } from './ui';

const ICONS = {
  overview: LayoutDashboard,
  users: Users,
  official: RefreshCw,
  heroes: Swords,
  items: Shield,
  counters: Crosshair,
  builds: Layers,
  snapshots: Database,
  verifications: BadgeCheck,
  tournaments: Trophy,
  missions: Target,
  achievements: Award,
  shop: ShoppingBag,
  analytics: ChartColumn,
  reports: Flag,
  community: Clapperboard,
  arcade: Gamepad2,
  support: MessageSquare,
  notifications: Bell,
  payments: CreditCard,
  audit: History,
} as const;
export type NavKey = keyof typeof ICONS;

/** Sidebar links; a section stays highlighted on its sub-pages (/heroes/tigreal/skills â†’ Heroes). */
export function NavLinks({ items, label }: { items: { key: NavKey; href: string; label: string }[]; label: string }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label={label} className="px-3 pb-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
      <ul className="flex gap-1 overflow-x-auto lg:flex-col">
        {items.map(({ key, href, label: text }) => {
          const Icon = ICONS[key];
          const active = isActive(href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex items-center gap-3 whitespace-nowrap rounded-xl border px-3 py-2.5 text-sm font-bold transition',
                  active ? 'border-primary/50 bg-primary/15 text-ink' : 'border-transparent text-muted hover:bg-surface hover:text-ink',
                )}
              >
                <Icon aria-hidden className={cx('size-4', active ? 'text-violet-300' : 'text-faint')} />
                {text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
