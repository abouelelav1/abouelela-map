'use client';

import { deleteAccount } from '@abouelela/shared';
import { createClient } from '@supabase/supabase-js';
import { useState, type FormEvent } from 'react';

import { Button, Notice } from '@/components/ui';
import type { Locale } from '@/lib/i18n';

import { deletionErrorCode, type DeletionErrorCode } from './deletionError';

const INPUT = 'h-12 w-full rounded-xl border border-line bg-obsidian/80 px-4 text-start text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/30';

const COPY = {
  ar: {
    email: 'الإيميل', password: 'الباسورد', confirm: 'فاهم إن المسح نهائي ومينفعش يرجع.', submit: 'امسح حسابي نهائي', busy: 'جاري المسح...',
    done: 'الحساب والملفات بتاعته اتمسحوا.',
    errors: {
      credentials: 'الإيميل أو الباسورد غلط. لو ناسي الباسورد، غيّره من شاشة الدخول في التطبيق.',
      team_captain: 'انت كابتن فريق فيه لاعبين. انقل الكابتنية أو حل الفريق من التطبيق الأول.',
      active_tournament: 'انت مسجّل في بطولة شغالة. انسحب منها من التطبيق الأول.',
      admin_account: 'حسابات الأدمن بتتمسح من أدمن تاني.',
      offline: 'مفيش اتصال. جرّب تاني.',
      unknown: 'المسح مكملش والحساب لسه موجود. جرّب تاني.',
    } satisfies Record<DeletionErrorCode, string>,
  },
  en: {
    email: 'E-mail', password: 'Password', confirm: 'I understand that this is permanent.', submit: 'Delete my account for good', busy: 'Deleting...',
    done: 'Your account and its files were deleted.',
    errors: {
      credentials: 'Wrong e-mail or password. If you forgot it, reset it from the sign-in screen in the app.',
      team_captain: 'You captain a team with members. Hand it over or disband it in the app first.',
      active_tournament: 'You are in a running tournament. Withdraw in the app first.',
      admin_account: 'Admin accounts are removed by another admin.',
      offline: 'No connection. Try again.',
      unknown: 'Deletion did not finish and the account still exists. Try again.',
    } satisfies Record<DeletionErrorCode, string>,
  },
};

/** Signs in inside this page only (nothing is stored in the browser) and deletes that account. */
export function DeleteAccountForm({ locale, url, anonKey }: { locale: Locale; url: string; anonKey: string }) {
  const t = COPY[locale];
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<DeletionErrorCode | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState('busy');
    setError(null);
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    try {
      const { data, error: failed } = await client.auth.signInWithPassword({ email: String(fd.get('email')).trim().toLowerCase(), password: String(fd.get('password')) });
      if (failed) throw failed;
      await deleteAccount(client, data.user.id);
      setState('done');
    } catch (err) {
      setError(deletionErrorCode(err));
      setState('idle');
      void client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
  };

  if (state === 'done') return <Notice tone="success">{t.done}</Notice>;
  return (
    <form onSubmit={(e) => void submit(e)} className="card-plain space-y-4 p-5">
      {error ? <Notice tone="danger">{t.errors[error]}</Notice> : null}
      <label className="block space-y-1.5 text-sm font-semibold text-muted">
        <span>{t.email}</span>
        <input name="email" type="email" dir="ltr" autoComplete="username" required className={INPUT} />
      </label>
      <label className="block space-y-1.5 text-sm font-semibold text-muted">
        <span>{t.password}</span>
        <input name="password" type="password" dir="ltr" autoComplete="current-password" required className={INPUT} />
      </label>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" required />
        {t.confirm}
      </label>
      <Button type="submit" variant="ghost" disabled={state === 'busy'}>{state === 'busy' ? t.busy : t.submit}</Button>
    </form>
  );
}
