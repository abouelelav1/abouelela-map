'use client';

import { useEffect, useState } from 'react';

import { cx } from './ui';

const EVERY = 60_000;

/** Whether the database answers, asked once a minute while the tab is in view. It starts as "connected": this page was just built from it. */
export function ServerStatus({ isAr, version }: { isAr: boolean; version: string }) {
  const [up, setUp] = useState(true);
  useEffect(() => {
    let live = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const ok = await fetch('/api/health', { cache: 'no-store' }).then((r) => r.ok, () => false);
      if (live) setUp(ok);
    };
    const down = () => setUp(false);
    const timer = setInterval(() => void check(), EVERY);
    const back = () => void check();
    window.addEventListener('online', back);
    window.addEventListener('offline', down);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener('online', back);
      window.removeEventListener('offline', down);
    };
  }, []);
  return (
    <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs">
      <span role="status" className="flex items-center gap-2 text-muted">
        <span aria-hidden className={cx('size-2 rounded-full', up ? 'bg-success' : 'bg-danger')} />
        {isAr ? 'الخادم: ' : 'Server: '}
        <span className={up ? 'text-success' : 'text-danger'}>{up ? (isAr ? 'متصل' : 'connected') : isAr ? 'مش متصل' : 'not connected'}</span>
      </span>
      <span className="ltr-term text-faint">v{version}</span>
    </div>
  );
}
