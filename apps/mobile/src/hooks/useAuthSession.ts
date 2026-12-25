import type { Session } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';

import { getSupabaseClient } from '@/lib/supabase';
import { useSettingsStore } from '@/stores/settingsStore';

interface AuthState {
  session: Session | null;
  userId: string | null;
  ready: boolean;
}

/** One session for the whole app, so a screen that opens later knows the player from its first frame. */
let state: AuthState = { session: null, userId: null, ready: false };
let started = false;
const listeners = new Set<() => void>();

function set(session: Session | null, ready: boolean) {
  if (state.session === session && state.ready === ready) return;
  state = { session, userId: session?.user.id ?? null, ready };
  for (const notify of listeners) notify();
}

function start() {
  if (started) return;
  started = true;
  const client = getSupabaseClient();
  if (!client) {
    state = { session: null, userId: null, ready: true };
    return;
  }
  void client.auth
    .getSession()
    .then(({ data }) => set(data.session, true))
    .catch((error: unknown) => {
      // A failed restore must not surface as an unhandled rejection, and must not leave
      // `ready` false forever: every session-gated screen waits on it.
      if (__DEV__) console.warn('[auth] could not restore the session', error);
      set(null, true);
    });
  client.auth.onAuthStateChange((event, next) => {
    // Losing the connection does not send SIGNED_OUT, so a known player stays known.
    if (event === 'SIGNED_OUT') useSettingsStore.getState().setKnownAccount(null);
    else if (next) useSettingsStore.getState().setKnownAccount(next.user.id);
    set(next, state.ready || next !== null);
  });
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
const read = () => {
  start();
  return state;
};

/**
 * Current Supabase session (null for guests and for builds without a backend).
 * `ready` is false only while the stored session is being restored.
 */
export function useAuthSession(): AuthState {
  return useSyncExternalStore(subscribe, read, read);
}
