import { Platform } from 'react-native';

import {
  isValidExpoPushToken,
  sanitizeNotificationRoute,
  type InAppNotificationItem,
  type NotificationKind,
  type NotificationLocalized,
} from '@/domain/notifications/rules';
import { getSupabaseClient } from '@/lib/supabase';

function asLocalized(raw: unknown): NotificationLocalized {
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const ar = typeof o.ar === 'string' ? o.ar : '';
    const en = typeof o.en === 'string' ? o.en : ar;
    return { ar: ar || en, en: en || ar };
  }
  return { ar: '', en: '' };
}

function toNotificationItem(row: Record<string, unknown>): InAppNotificationItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    kind: String(row.kind ?? 'announcement') as NotificationKind,
    title: asLocalized(row.title),
    body: asLocalized(row.body),
    route: sanitizeNotificationRoute(row.route ? String(row.route) : null),
    readAt: row.read_at ? String(row.read_at) : null,
    pushSentAt: row.push_sent_at ? String(row.push_sent_at) : null,
    createdAt: String(row.created_at ?? ''),
  };
}

export async function fetchMyNotifications(userId: string | null): Promise<InAppNotificationItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from('notifications')
    .select('id,user_id,kind,title,body,route,read_at,push_sent_at,created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  // Let the inbox show an error: an empty list would claim there are no notifications.
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(toNotificationItem);
}

export async function fetchUnreadNotificationCount(userId: string | null): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return 0;

  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);

  if (error) return 0;
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .is('read_at', null);
}

export async function markAllNotificationsRead(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.rpc('mark_all_notifications_read');
}

export async function saveExpoPushToken(token: string, locale: 'ar' | 'en'): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !isValidExpoPushToken(token)) return false;

  const platform = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
  const { error } = await supabase.rpc('upsert_push_token', {
    p_token: token.trim(),
    p_platform: platform,
    p_locale: locale,
  });
  return !error;
}

export function subscribeToMyNotifications(userId: string, onChange: () => void): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      () => onChange(),
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

/** Removes this device's token from the signed-in account (call before signing out). */
export async function removeExpoPushToken(token: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isValidExpoPushToken(token)) return;
  await supabase.from('push_tokens').delete().eq('expo_push_token', token.trim());
}
