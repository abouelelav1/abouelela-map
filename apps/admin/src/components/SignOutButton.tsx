import { LogOut } from 'lucide-react';

import { ROUTES } from '@/lib/auth/access';

export function SignOutButton({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <form action={ROUTES.signOut} method="post">
      <button
        type="submit"
        className={
          compact
            ? 'inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-ink transition-colors hover:border-danger/60 hover:text-red-200'
            : 'inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface/60 px-5 text-sm font-bold text-ink transition hover:border-danger/60'
        }
      >
        <LogOut aria-hidden className="size-4 rtl:-scale-x-100" />
        {label}
      </button>
    </form>
  );
}
