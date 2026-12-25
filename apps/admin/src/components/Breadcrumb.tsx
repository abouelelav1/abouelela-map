'use client';

import { House } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { hrefOf, sectionOf, type NavKey } from './nav';

/** Dashboard / group / section. */
export function Breadcrumb({ labels, home, isAr }: { labels: Record<NavKey, string>; home: string; isAr: boolean }) {
  const { group, key } = sectionOf(usePathname());
  const slash = <span aria-hidden className="text-faint">/</span>;
  return (
    <nav aria-label={isAr ? 'مكانك في اللوحة' : 'You are here'} className="flex min-w-0 items-center gap-2 text-sm text-muted">
      <Link href="/" className="flex items-center gap-2 hover:text-ink">
        <House aria-hidden className="size-4" />
        <span className="hidden sm:inline">{home}</span>
      </Link>
      {group ? <>{slash}<span className="hidden md:inline">{isAr ? group.ar : group.en}</span><span className="hidden md:inline">{slash}</span></> : slash}
      <Link href={hrefOf(key)} aria-current="page" className="truncate font-bold text-ink">{labels[key]}</Link>
    </nav>
  );
}
