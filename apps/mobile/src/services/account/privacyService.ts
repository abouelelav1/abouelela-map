import { deleteAccount } from '@abouelela/shared';

import { parsePrivacy, privacyRow, type PrivacySettings } from '@/domain/account/privacy';
import { DEFAULT_PREFS, parsePrefs, prefsRow, type NotificationPrefs } from '@/domain/notifications/preferences';
import { getSupabaseClient } from '@/lib/supabase';

/** Privacy, account deletion and notification preferences (migration 024). */

function client() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('offline');
  return supabase;
}

export async function fetchPrivacy(userId: string): Promise<PrivacySettings> {
  const { data, error } = await client()
    .from('profiles')
    .select('profile_visibility, hide_activity, show_on_leaderboard')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return parsePrivacy(data as Record<string, unknown> | null);
}

export async function updatePrivacy(userId: string, settings: PrivacySettings): Promise<void> {
  const { error } = await client().from('profiles').update(privacyRow(settings)).eq('id', userId);
  if (error) throw error;
}

/** Permanently deletes the signed-in account and its uploaded files. The caller signs out locally afterwards. */
export async function deleteMyAccount(userId: string): Promise<void> {
  await deleteAccount(client(), userId);
}

/** Sends a confirmation to the new address; the change applies once the player confirms it. */
export async function requestEmailChange(email: string): Promise<void> {
  const { error } = await client().auth.updateUser({ email: email.trim().toLowerCase() });
  if (error) throw error;
}

export async function fetchNotificationPrefs(userId: string): Promise<NotificationPrefs> {
  const supabase = getSupabaseClient();
  if (!supabase) return DEFAULT_PREFS;
  const { data, error } = await supabase.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return parsePrefs(data as Record<string, unknown> | null);
}

export async function saveNotificationPrefs(userId: string, prefs: NotificationPrefs): Promise<void> {
  const { error } = await client().from('notification_preferences').upsert(prefsRow(userId, prefs), { onConflict: 'user_id' });
  if (error) throw error;
}
