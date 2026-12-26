'use client';

import { Award, BadgeCheck, Bell, ChartColumn, Clapperboard, CreditCard, Crosshair, Database, Flag, Gamepad2, Headphones, History, Layers, LayoutDashboard, Menu, Radio, RefreshCw, Shield, ShoppingCart, Swords, Target, Trophy, UserCog, Users, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { hrefOf, NAV_GROUPS, sectionOf, type NavKey } from './nav';
import { cx } from './ui';

const ICONS = {
  overview: LayoutDashboard,
  users: UserCog,
  official: RefreshCw,
  heroes: Swords,
  items: Shield,
  counters: Crosshair,
  builds: Layers,
  matches: Clapperboard,
  challenges: Radio,
  snapshots: Database,
  verifications: BadgeCheck,
  tournaments: Trophy,
  missions: Target,
  achievements: Award,
  shop: ShoppingCart,
  analytics: ChartColumn,
  reports: Flag,
  community: Users,
  arcade: Gamepad2,
  support: Headphones,
  notifications: Bell,
  payments: CreditCard,
  audit: History,
} as const satisfies Record<NavKey, unknown>;

type Labels = Record<NavKey, string>;

function NavLink({ section, label, active, badge, onGo }: { section: NavKey; label: string; active: boolean; badge?: ReactNode; onGo: () => void }) {
  // The whole page is fetched once the pointer is on its link, so the click opens it at once.
  const [near, setNear] = useState(false);
  const Icon = ICONS[section];
  return (
    <Link
      href={hrefOf(section)}
      prefetch={near ? true : null}
      onMouseEnter={() => setNear(true)}
      onFocus={() => setNear(true)}
      onClick={onGo}
      aria-current={active ? 'page' : undefined}
      className={cx('flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors', active ? 'bg-primary text-white' : 'text-ink/90 hover:bg-elevated')}
    >
      <Icon aria-hidden className={cx('size-4.5 shrink-0', active ? 'text-white' : 'text-muted')} />
      <span className="flex-1 truncate">{label}</span>
      {badge}
    </Link>
  );
}

/** The sidebar: always there on a wide screen, behind a button on a small one. */
export function Sidebar({ brand, labels, isAr, menuLabel, badges, footer }: { brand: ReactNode; labels: Labels; isAr: boolean; menuLabel: string; badges: Partial<Record<NavKey, ReactNode>>; footer: ReactNode }) {
  const active = sectionOf(usePathname()).key;
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const link = (key: NavKey) => <NavLink key={key} section={key} label={labels[key]} active={active === key} badge={badges[key]} onGo={close} />;
  return (
    <>
      <div className="flex items-center justify-between border-b border-line bg-surface-deep px-4 py-3 lg:hidden">
        {brand}
        <button type="button" onClick={() => setOpen(true)} aria-label={menuLabel} aria-expanded={open} className="btn-quiet size-10 p-0">
          <Menu aria-hidden className="size-5" />
        </button>
      </div>
      {open ? <button type="button" aria-label={isAr ? 'اقفل القايمة' : 'Close the menu'} onClick={close} className="fixed inset-0 z-30 bg-black/70 lg:hidden" /> : null}
      <aside className={cx('fixed inset-y-0 start-0 z-40 w-64 shrink-0 flex-col border-e border-line bg-surface-deep lg:sticky lg:top-0 lg:z-auto lg:flex lg:h-dvh', open ? 'flex' : 'hidden')}>
        <div className="flex items-center justify-between border-b border-line px-4 py-4">
          {brand}
          <button type="button" onClick={close} aria-label={isAr ? 'اقفل القايمة' : 'Close the menu'} className="btn-quiet size-9 p-0 lg:hidden">
            <X aria-hidden className="size-4" />
          </button>
        </div>
        <nav aria-label={menuLabel} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-4">
          {link('overview')}
          {NAV_GROUPS.map((g) => (
            <div key={g.key}>
              <h2 className="mb-1 px-3 text-xs font-medium text-faint">{isAr ? g.ar : g.en}</h2>
              <div className="space-y-0.5">{g.items.map(link)}</div>
            </div>
          ))}
        </nav>
        {footer}
      </aside>
    </>
  );
}
