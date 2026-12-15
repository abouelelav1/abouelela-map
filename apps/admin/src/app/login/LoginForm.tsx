'use client';

import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useActionState, useState } from 'react';

import { Button, Notice } from '@/components/ui';
import type { Dictionary } from '@/lib/i18n';

import { signIn, type LoginState } from './actions';

const INITIAL: LoginState = { error: null, email: '' };

export function LoginForm({ t, next }: { t: Dictionary['login']; next: string }) {
  const [state, action, pending] = useActionState(signIn, INITIAL);
  const [showPassword, setShowPassword] = useState(false);
  const fieldError = state.error === 'missing_fields' || state.error === 'invalid_email';

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />

      {state.error ? <Notice tone="danger">{t.errors[state.error]}</Notice> : null}

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">{t.email}</span>
        <input
          name="email"
          type="email"
          dir="ltr"
          autoComplete="username"
          inputMode="email"
          required
          defaultValue={state.email}
          aria-invalid={fieldError || undefined}
          className="h-12 rounded-xl border border-line bg-obsidian/80 px-4 text-start text-ink outline-none transition placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-muted">{t.password}</span>
        <span className="relative flex">
          <input
            name="password"
            type={showPassword ? 'text' : 'password'}
            dir="ltr"
            autoComplete="current-password"
            required
            aria-invalid={state.error === 'missing_fields' || undefined}
            className="h-12 w-full rounded-xl border border-line bg-obsidian/80 px-4 pe-12 text-start text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={t.password}
            aria-pressed={showPassword}
            className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-muted hover:text-ink"
          >
            {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </span>
      </label>

      <Button type="submit" disabled={pending} className="mt-2 w-full">
        <LogIn aria-hidden className="size-4 rtl:-scale-x-100" />
        {pending ? t.submitting : t.submit}
      </Button>
    </form>
  );
}
