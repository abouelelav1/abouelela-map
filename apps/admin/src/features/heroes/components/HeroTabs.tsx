'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cx } from '@/components/ui';

export function HeroTabs({ heroId, labels, skillsBadge }: { heroId: string; labels: { details: string; skills: string; history: string }; skillsBadge: string }) {
  const pathname = usePathname();
  const base = `/heroes/${heroId}`;
  const tabs = [
    { href: base, label: labels.details },
    { href: `${base}/skills`, label: labels.skills, badge: skillsBadge },
    { href: `${base}/history`, label: labels.history },
  ];
  return (
    <nav aria-label={labels.details} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cx(
              '-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-bold transition',
              active ? 'border-gold text-ink' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {tab.label}
            {tab.badge ? <span className="rounded-md bg-surface px-1.5 font-display text-xs text-muted">{tab.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
