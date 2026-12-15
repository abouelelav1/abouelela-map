import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { decideAccess, classifyPath } from '@/lib/auth/access';
import { parseAdminRole } from '@/lib/auth/roles';
import { readSupabaseConfig } from '@/lib/env';
import { createProxyClient } from '@/lib/supabase/proxy';

/**
 * Runs before every page request (Next.js 16 "proxy", formerly middleware):
 * 1. refreshes the Supabase session cookies,
 * 2. lets only users with a row in `admin_roles` (super_admin / content_editor) past the
 *    login, no-access and setup pages.
 * Pages and server actions repeat the check with `requireAdmin()` (defence in depth).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const env = readSupabaseConfig();

  if (!env.ok) {
    const decision = decideAccess({ pathname, search, configured: false, signedIn: false, role: null });
    return decision.action === 'redirect' ? NextResponse.redirect(new URL(decision.to, request.url)) : NextResponse.next();
  }

  const client = createProxyClient(request, env.config);
  // getClaims() verifies the JWT (locally when the project uses asymmetric keys) and refreshes it.
  const { data: claimsData } = await client.supabase.auth.getClaims();
  const signedIn = Boolean(claimsData?.claims?.sub);

  let role = null;
  if (signedIn && classifyPath(pathname) !== 'signout') {
    const { data } = await client.supabase.rpc('current_admin_role');
    role = parseAdminRole(data);
  }

  const decision = decideAccess({ pathname, search, configured: true, signedIn, role });
  return decision.action === 'redirect' ? client.redirect(decision.to) : client.response();
}

export const config = {
  // Everything except Next internals and static files.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|brand/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
