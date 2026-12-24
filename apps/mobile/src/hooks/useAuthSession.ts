import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

import { getSupabaseClient } from '@/lib/supabase';

/**
 * Current Supabase session (null for guests and for builds without a backend).
 * `ready` is false only while the stored session is being restored.
 */
export function useAuthSession(): { session: Session | null; userId: string | null; ready: boolean } {
  const client = getSupabaseClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!client);

  useEffect(() => {
    if (!client) return;
    let mounted = true;
    void client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        setReady(true);
      })
      .catch((error: unknown) => {
        // A failed restore must not surface as an unhandled rejection, and must not leave
        // `ready` false forever — every session-gated screen waits on it.
        if (!mounted) return;
        if (__DEV__) console.warn('[auth] could not restore the session', error);
        setSession(null);
        setReady(true);
      });
    const { data } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  return { session, userId: session?.user.id ?? null, ready };
}
