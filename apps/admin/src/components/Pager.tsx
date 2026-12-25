import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { pageNumbers, type PageInfo } from '@/lib/paging';

import { cx } from './ui';

interface PagerProps {
  info: PageInfo;
  isAr: boolean;
  /** What is counted: ['منتج', 'items']. */
  noun: readonly [ar: string, en: string];
  /** Pages are addresses (server lists) or a callback (lists already in the browser). */
  hrefFor?: (page: number) => string;
  onPage?: (page: number) => void;
}

const CELL = 'inline-flex size-9 items-center justify-center rounded-lg border text-sm font-bold transition-colors';

/** "Showing 1 to 12 of 107" and the page numbers. */
export function Pager({ info, isAr, noun, hrefFor, onPage }: PagerProps) {
  const { page, pages, total, from, to } = info;
  if (total === 0) return null;
  const cell = (n: number, children: ReactNode, label: string, on = false) => {
    const className = cx(CELL, on ? 'border-primary bg-primary text-white' : 'border-line text-muted hover:border-primary/60 hover:text-ink');
    if (n < 1 || n > pages) return <span key={label} aria-hidden className={cx(CELL, 'border-line/50 text-faint/50')}>{children}</span>;
    return hrefFor ? (
      <Link key={label} href={hrefFor(n)} aria-label={label} aria-current={on ? 'page' : undefined} className={className}>{children}</Link>
    ) : (
      <button key={label} type="button" onClick={() => onPage?.(n)} aria-label={label} aria-current={on ? 'page' : undefined} className={className}>{children}</button>
    );
  };
  return (
    <nav aria-label={isAr ? 'الصفحات' : 'Pages'} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">{isAr ? `عرض ${from} - ${to} من أصل ${total} ${noun[0]}` : `Showing ${from} - ${to} of ${total} ${noun[1]}`}</p>
      {pages > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {cell(page - 1, <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />, isAr ? 'الصفحة اللي قبلها' : 'Previous page')}
          {pageNumbers(page, pages).map((n, i) => (n === null ? <span key={`gap${i}`} className="px-1 text-faint">…</span> : cell(n, n, isAr ? `صفحة ${n}` : `Page ${n}`, n === page)))}
          {cell(page + 1, <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />, isAr ? 'الصفحة اللي بعدها' : 'Next page')}
        </div>
      ) : null}
    </nav>
  );
}
