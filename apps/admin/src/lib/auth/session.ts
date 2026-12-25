import 'server-only';

import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { createSupabaseServerClient } from '@/lib/supabase/server';

import { ROUTES } from './access';
import { parseAdminRole, type AdminRole } from './roles';

export interface AdminSession {
  user: User;
  role: AdminRole;
}

export type SessionState =
  | { status: 'not_configured' }
  | { status: 'signed_out' }
  | { status: 'no_role'; user: User }
  | { status: 'admin'; session: AdminSession };

/**
 * Authoritative check (the proxy only does a fast pre-check): `auth.getUser()` validates the
 * session with Supabase Auth, and `current_admin_role()` reads `admin_roles` for that user under
 * RLS. Cached per request so layouts, pages and actions share one lookup.
 */
export const getSessionState = cache(async (): Promise<SessionState> => {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: 'not_configured' };
  // Asked together: the role is read under RLS with the same session, so neither needs the other's answer.
  const [{ data, error }, { data: role }] = await Promise.all([supabase.auth.getUser(), supabase.rpc('current_admin_role')]);
  if (error || !data.user) return { status: 'signed_out' };
  const parsed = parseAdminRole(role);
  return parsed ? { status: 'admin', session: { user: data.user, role: parsed } } : { status: 'no_role', user: data.user };
});

/** Use at the top of every admin page, layout and server action. */
export async function requireAdmin(): Promise<AdminSession> {
  const state = await getSessionState();
  switch (state.status) {
    case 'admin':
      return state.session;
    case 'not_configured':
      redirect(ROUTES.notConfigured);
    case 'signed_out':
      redirect(ROUTES.login);
    case 'no_role':
      redirect(ROUTES.noAccess);
  }
}
