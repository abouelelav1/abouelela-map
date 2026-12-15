import 'server-only';

import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import { readSupabaseConfig } from '@/lib/env';

/**
 * A fresh Supabase client for the current request (Server Components, Server Actions, Route
 * Handlers). Cookie writes fail silently inside Server Components; the proxy refreshes the
 * session on every request, so that is safe.
 * Returns null when the project is not configured.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const env = readSupabaseConfig();
  if (!env.ok) return null;
  const store = await cookies();
  return createServerClient(env.config.url, env.config.anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there.
        }
      },
    },
  });
}
