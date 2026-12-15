import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

import type { SupabasePublicConfig } from '@/lib/env';

/**
 * Proxy-side Supabase client. Refreshed auth cookies (and the no-cache headers that must travel
 * with them) are written to both the forwarded request and the response, as @supabase/ssr requires.
 */
export function createProxyClient(request: NextRequest, config: SupabasePublicConfig) {
  let response = NextResponse.next({ request });
  const pendingHeaders: Record<string, string> = {};

  const supabase: SupabaseClient = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        Object.assign(pendingHeaders, headers);
        for (const [key, value] of Object.entries(pendingHeaders)) response.headers.set(key, value);
      },
    },
  });

  return {
    supabase,
    /** The pass-through response carrying any refreshed cookies. */
    response: () => response,
    /** A redirect that keeps refreshed cookies and cache headers. */
    redirect: (to: string) => {
      const target = new URL(to, request.url);
      const redirectResponse = NextResponse.redirect(target);
      for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie);
      for (const [key, value] of Object.entries(pendingHeaders)) redirectResponse.headers.set(key, value);
      return redirectResponse;
    },
  };
}
