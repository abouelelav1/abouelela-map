import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import { collectPages } from './domain/paging';
import {
  BROADCAST_CHUNK_SIZE,
  buildExpoMessages,
  chunkArray,
  EXPO_BATCH_SIZE,
  type BroadcastAudience,
  type LocalizedNotification,
  type NotificationKind,
  type NotificationPayload,
} from './domain/notifications';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

export interface NotificationLogRow {
  id: string;
  kind: NotificationKind;
  title: LocalizedNotification;
  body: LocalizedNotification;
  route: string | null;
  read_at: string | null;
  push_sent_at: string | null;
  created_at: string;
}

export interface NotificationsDashboardData {
  page: number;
  recent: NotificationLogRow[];
  activeTokensCount: number;
  totalSentCount: number;
  unreadCount: number;
  migrationReady: boolean;
}

async function sendExpoPushBatches(
  tokens: readonly { token: string; locale: 'ar' | 'en' }[],
  payload: NotificationPayload,
): Promise<number> {
  const messages = buildExpoMessages(tokens, payload);
  if (!messages.length) return 0;

  let dispatched = 0;
  for (const batch of chunkArray(messages, EXPO_BATCH_SIZE)) {
    try {
      const res = await fetch(EXPO_PUSH_ENDPOINT, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) dispatched += batch.length;
    } catch {
      // Non-fatal: in-app inbox row is already saved.
    }
  }
  return dispatched;
}

/**
 * Inserts in-app notification rows and dispatches Expo Push messages to any active device tokens.
 * Never throws so parent workflows (verifications, tournaments, support) never fail.
 */
export async function notifyPlayers(
  db: SupabaseClient,
  userIds: readonly string[],
  payload: NotificationPayload,
): Promise<{ inserted: number; pushed: number }> {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (!uniqueIds.length) return { inserted: 0, pushed: 0 };

  try {
    const rows = uniqueIds.map((uid) => ({
      user_id: uid,
      kind: payload.kind,
      title: payload.title,
      body: payload.body,
      route: payload.route,
    }));

    const insertRes = await db.from('notifications').insert(rows).select('id');
    if (insertRes.error) return { inserted: 0, pushed: 0 };

    const insertedIds = ((insertRes.data ?? []) as { id: string }[]).map((r) => r.id);

    // Respects each player's notification preferences and quiet hours (migration 024).
    // Falls back to every enabled token if the preference function is not deployed yet.
    const targetsRes = await db.rpc('push_targets', { p_user_ids: uniqueIds, p_kind: payload.kind });
    const tokenRes: { data: unknown } = targetsRes.error
      ? await db.from('push_tokens').select('expo_push_token,locale').in('user_id', uniqueIds).eq('enabled', true)
      : targetsRes;

    const tokens = ((tokenRes.data ?? []) as { expo_push_token: string; locale: string }[]).map((t) => ({
      token: t.expo_push_token,
      locale: (t.locale === 'en' ? 'en' : 'ar') as 'ar' | 'en',
    }));

    const pushed = await sendExpoPushBatches(tokens, payload);
    if (pushed > 0 && insertedIds.length) {
      await db
        .from('notifications')
        .update({ push_sent_at: new Date().toISOString() })
        .in('id', insertedIds);
    }

    return { inserted: insertedIds.length, pushed };
  } catch {
    return { inserted: 0, pushed: 0 };
  }
}

export async function notifyPlayer(
  db: SupabaseClient,
  userId: string,
  payload: NotificationPayload,
): Promise<{ inserted: number; pushed: number }> {
  return notifyPlayers(db, [userId], payload);
}

export async function sendBroadcastNotification(
  db: SupabaseClient,
  adminUserId: string,
  audience: BroadcastAudience,
  payload: NotificationPayload,
): Promise<Result<{ inserted: number; pushed: number }>> {
  let targetIds: string[] = [];

  if (audience === 'self') {
    targetIds = [adminUserId];
  } else {
    const nowIso = new Date().toISOString();
    // Every page is ordered by primary key: without a stable order, pages can overlap or skip players.
    const ids = await collectPages<string>(async (from, to) => {
      if (audience === 'verified') {
        const { data, error } = await db
          .from('player_verifications')
          .select('user_id')
          .eq('status', 'approved')
          .gt('expires_at', nowIso)
          .order('id')
          .range(from, to);
        return error ? fail(mapDbError(error) ?? 'unknown') : ok(((data ?? []) as { user_id: string }[]).map((r) => r.user_id));
      }
      const { data, error } = await db.from('profiles').select('id').order('id').range(from, to);
      return error ? fail(mapDbError(error) ?? 'unknown') : ok(((data ?? []) as { id: string }[]).map((r) => r.id));
    });
    if (!ids.ok) return fail(ids.error);
    targetIds = [...new Set(ids.data)];
  }

  // Sent in chunks: the API returns at most 1,000 rows per call, so one big call would save every
  // inbox row but push to only the first 1,000 devices.
  const total = { inserted: 0, pushed: 0 };
  for (const chunk of chunkArray(targetIds, BROADCAST_CHUNK_SIZE)) {
    const res = await notifyPlayers(db, chunk, payload);
    total.inserted += res.inserted;
    total.pushed += res.pushed;
  }
  return ok(total);
}

export const NOTIFICATIONS_PAGE = 20;

export async function loadNotificationsDashboard(db: SupabaseClient, page = 1): Promise<Result<NotificationsDashboardData>> {
  const from = (page - 1) * NOTIFICATIONS_PAGE;
  // The page and the total come from one query.
  const [recentRes, tokensRes, unreadRes] = await Promise.all([
    db
      .from('notifications')
      .select('id,kind,title,body,route,read_at,push_sent_at,created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + NOTIFICATIONS_PAGE - 1),
    db.from('push_tokens').select('id', { count: 'exact', head: true }).eq('enabled', true),
    db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
  ]);

  if (recentRes.error) {
    const msg = (recentRes.error.message ?? '').toLowerCase();
    if (msg.includes('does not exist') || msg.includes('schema cache')) {
      return ok({
        page: 1,
        recent: [],
        activeTokensCount: 0,
        totalSentCount: 0,
        unreadCount: 0,
        migrationReady: false,
      });
    }
    // A page past the end (an old link): show the first one.
    if (page > 1 && recentRes.error.code === 'PGRST103') return loadNotificationsDashboard(db);
    return fail(mapDbError(recentRes.error) ?? 'unknown');
  }

  return ok({
    page,
    recent: (recentRes.data ?? []) as unknown as NotificationLogRow[],
    activeTokensCount: tokensRes.count ?? 0,
    totalSentCount: recentRes.count ?? 0,
    unreadCount: unreadRes.count ?? 0,
    migrationReady: true,
  });
}
