'use server';

import { redirect } from 'next/navigation';

import { ROUTES, safeNextPath } from '@/lib/auth/access';
import { mapAuthError, validateLoginInput, type LoginError } from '@/lib/auth/loginErrors';
import { parseAdminRole } from '@/lib/auth/roles';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface LoginState {
  error: LoginError | null;
  email: string;
}

/**
 * Password sign-in for admins. A valid account without an `admin_roles` row is signed straight
 * back out, so no non-admin session lingers in the admin domain.
 */
export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const next = safeNextPath(String(formData.get('next') ?? ''));

  const invalid = validateLoginInput(email, password);
  if (invalid) return { error: invalid, email };

  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect(ROUTES.notConfigured);

  let failure: LoginError | null = null;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    failure = mapAuthError(error);
    if (!failure) {
      const { data: role, error: roleError } = await supabase.rpc('current_admin_role');
      if (roleError) failure = mapAuthError(roleError) ?? 'unknown';
      else if (!parseAdminRole(role)) {
        await supabase.auth.signOut();
        failure = 'no_access';
      }
    }
  } catch (error) {
    failure = mapAuthError(error as Error) ?? 'network';
  }

  if (failure) return { error: failure, email };
  redirect(next);
}
