import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const admin = join(root, 'apps', 'admin');
const mobile = join(root, 'apps', 'mobile');

function writeOut(base, relPath, content) {
  const full = join(base, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  console.log(`[ok] ${full.replace(root + '\\', '').replace(root + '/', '')}`);
}

const errorsTs = readFileSync(join(admin, 'src/lib/db/errors.ts'), 'utf8');
const resultProp = /\bdata\s*:/.test(errorsTs) ? 'data' : 'value';

// ===========================================================================
// PART A: SUPABASE MIGRATION 014 (Push Tokens + In-App Notifications Inbox)
// ===========================================================================
writeOut(
  root,
  'supabase/migrations/014_push_notifications.sql',
  `-- =====================================================================================
-- MOBA PRO — Migration 014: Expo Push Tokens & In-App Realtime Notifications Inbox
-- Idempotent: safe to run in Supabase SQL Editor.
-- =====================================================================================

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null unique
    check (expo_push_token ~ '^(ExponentPushToken|ExpoPushToken)\\[[A-Za-z0-9_-]+\\]$'),
  platform text not null check (platform in ('android', 'ios', 'web')),
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id) where enabled;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in (
    'verification_approved',
    'verification_rejected',
    'payment_approved',
    'payment_rejected',
    'tournament_bracket_ready',
    'match_resolved',
    'support_reply',
    'announcement'
  )),
  title jsonb not null,
  body jsonb not null,
  route text,
  read_at timestamptz,
  push_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx on public.notifications (user_id) where read_at is null;

-- Register or refresh the caller's Expo push token (re-assigns device if user switched accounts).
create or replace function public.upsert_push_token(
  p_token text,
  p_platform text,
  p_locale text default 'ar'
)
returns public.push_tokens
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_row public.push_tokens;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  insert into public.push_tokens (user_id, expo_push_token, platform, locale, enabled, updated_at)
  values (v_user, btrim(p_token), p_platform, coalesce(nullif(p_locale, ''), 'ar'), true, now())
  on conflict (expo_push_token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        locale = excluded.locale,
        enabled = true,
        updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

-- Mark all unread notifications for the caller as read.
create or replace function public.mark_all_notifications_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  update public.notifications
    set read_at = now()
    where user_id = v_user and read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- RLS
alter table public.push_tokens enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "push_tokens: own or admin read" on public.push_tokens;
create policy "push_tokens: own or admin read" on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "push_tokens: own delete" on public.push_tokens;
create policy "push_tokens: own delete" on public.push_tokens for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "notifications: own or admin read" on public.notifications;
create policy "notifications: own or admin read" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "notifications: own mark read" on public.notifications;
create policy "notifications: own mark read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "notifications: admin insert" on public.notifications;
create policy "notifications: admin insert" on public.notifications for insert to authenticated
  with check (public.is_admin());

drop policy if exists "notifications: admin update" on public.notifications;
create policy "notifications: admin update" on public.notifications for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on function public.upsert_push_token(text, text, text) from public, anon;
grant execute on function public.upsert_push_token(text, text, text) to authenticated;
revoke all on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- Enable live Realtime delivery to mobile inbox
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
`,
);

// ===========================================================================
// PART B: ADMIN NOTIFICATIONS DOMAIN, DISPATCHER, ACTIONS & BROADCAST PAGE
// ===========================================================================

writeOut(
  admin,
  'src/features/notifications/domain/notifications.ts',
  `export const NOTIFICATION_KINDS = [
  'verification_approved',
  'verification_rejected',
  'payment_approved',
  'payment_rejected',
  'tournament_bracket_ready',
  'match_resolved',
  'support_reply',
  'announcement',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export interface LocalizedNotification {
  ar: string;
  en: string;
}

export interface NotificationPayload {
  kind: NotificationKind;
  title: LocalizedNotification;
  body: LocalizedNotification;
  route: string | null;
}

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: 'default';
  data: {
    kind: NotificationKind;
    route: string | null;
  };
}

export const EXPO_TOKEN_REGEX = /^(ExponentPushToken|ExpoPushToken)\\[[A-Za-z0-9_-]+\\]$/;
export const EXPO_BATCH_SIZE = 100;

export function isValidExpoPushToken(token: string): boolean {
  return EXPO_TOKEN_REGEX.test(token.trim());
}

export function chunkArray<T>(items: readonly T[], size = EXPO_BATCH_SIZE): T[][] {
  if (size <= 0) return [items.slice()];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export function buildExpoMessages(
  tokens: readonly { token: string; locale: 'ar' | 'en' }[],
  payload: NotificationPayload,
): ExpoPushMessage[] {
  const seen = new Set<string>();
  const messages: ExpoPushMessage[] = [];
  for (const item of tokens) {
    const clean = item.token.trim();
    if (!isValidExpoPushToken(clean) || seen.has(clean)) continue;
    seen.add(clean);
    const isAr = item.locale !== 'en';
    messages.push({
      to: clean,
      title: isAr ? payload.title.ar : payload.title.en,
      body: isAr ? payload.body.ar : payload.body.en,
      sound: 'default',
      channelId: 'default',
      data: {
        kind: payload.kind,
        route: payload.route,
      },
    });
  }
  return messages;
}

export type BroadcastAudience = 'all' | 'verified' | 'self';

export function validateBroadcastInput(input: {
  audience: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  route?: string;
}):
  | {
      ok: true;
      data: {
        audience: BroadcastAudience;
        payload: NotificationPayload;
      };
    }
  | { ok: false; error: 'bad_audience' | 'bad_title' | 'bad_body' | 'bad_route' } {
  if (input.audience !== 'all' && input.audience !== 'verified' && input.audience !== 'self') {
    return { ok: false, error: 'bad_audience' };
  }
  const titleAr = input.titleAr.trim();
  const titleEn = input.titleEn.trim();
  if (titleAr.length < 3 || titleAr.length > 100 || titleEn.length < 3 || titleEn.length > 100) {
    return { ok: false, error: 'bad_title' };
  }
  const bodyAr = input.bodyAr.trim();
  const bodyEn = input.bodyEn.trim();
  if (bodyAr.length < 5 || bodyAr.length > 400 || bodyEn.length < 5 || bodyEn.length > 400) {
    return { ok: false, error: 'bad_body' };
  }
  const rawRoute = (input.route ?? '').trim();
  if (rawRoute && !/^\\/[a-zA-Z0-9/_-]{1,120}$/.test(rawRoute)) {
    return { ok: false, error: 'bad_route' };
  }
  return {
    ok: true,
    data: {
      audience: input.audience,
      payload: {
        kind: 'announcement',
        title: { ar: titleAr, en: titleEn },
        body: { ar: bodyAr, en: bodyEn },
        route: rawRoute || null,
      },
    },
  };
}

export function verificationApprovedPayload(): NotificationPayload {
  return {
    kind: 'verification_approved',
    title: { ar: 'تم توثيق حسابك الموسمي ✓', en: 'Seasonal Verification Approved ✓' },
    body: {
      ar: 'مبروك! حسابك موثّق لمدة 90 يوم. يمكنك الآن التسجيل في البطولات الرسمية وتكوين الفرق.',
      en: 'Congrats! Your account is verified for 90 days. You can now join tournaments and teams.',
    },
    route: '/account/verify',
  };
}

export function verificationRejectedPayload(reason: string): NotificationPayload {
  return {
    kind: 'verification_rejected',
    title: { ar: 'تحديث بخصوص طلب التوثيق', en: 'Verification Request Update' },
    body: {
      ar: \`لم يتم قبول الطلب: \${reason}. راجع الملاحظة وأعد الإرسال.\`,
      en: \`Your request was not approved: \${reason}. Please review and resubmit.\`,
    },
    route: '/account/verify',
  };
}

export function tournamentBracketReadyPayload(tournamentId: string, titleAr: string, titleEn: string): NotificationPayload {
  return {
    kind: 'tournament_bracket_ready',
    title: { ar: 'جدول البطولة جاهز الآن!', en: 'Tournament Bracket is Live!' },
    body: {
      ar: \`تم توليد جدول المواجهات لبطولة \${titleAr}. ادخل الآن لمعرفة خصمك.\`,
      en: \`The bracket for \${titleEn} is live. Open now to see your opponent.\`,
    },
    route: \`/tournaments/\${tournamentId}\`,
  };
}

export function matchResolvedPayload(tournamentId: string, scoreA: number, scoreB: number): NotificationPayload {
  return {
    kind: 'match_resolved',
    title: { ar: 'تم اعتماد نتيجة مباراتك', en: 'Match Result Finalized' },
    body: {
      ar: \`اعتمد طاقم التحكيم النتيجة النهائية (\${scoreA} - \${scoreB}). راجع جدول البطولة.\`,
      en: \`Referees finalized your match result (\${scoreA} - \${scoreB}). Check the bracket.\`,
    },
    route: tournamentId ? \`/tournaments/\${tournamentId}\` : '/tournaments',
  };
}

export function supportReplyPayload(ticketId: string, subject: string): NotificationPayload {
  return {
    kind: 'support_reply',
    title: { ar: 'رد جديد من فريق دعم MOBA PRO', en: 'New Reply from MOBA PRO Support' },
    body: {
      ar: \`تم الرد على تذكرتك: \${subject}\`,
      en: \`Staff replied to your ticket: \${subject}\`,
    },
    route: \`/support/\${ticketId}\`,
  };
}
`,
);

writeOut(
  admin,
  'src/features/notifications/domain/notifications.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildExpoMessages,
  chunkArray,
  isValidExpoPushToken,
  tournamentBracketReadyPayload,
  validateBroadcastInput,
} from './notifications';

describe('admin notifications domain', () => {
  it('validates Expo push tokens and deduplicates messages by locale', () => {
    assert.equal(isValidExpoPushToken('ExponentPushToken[abc123_XYZ-9]'), true);
    assert.equal(isValidExpoPushToken('ExpoPushToken[token_42]'), true);
    assert.equal(isValidExpoPushToken('not-a-token'), false);

    const payload = tournamentBracketReadyPayload('t-1', 'كأس موبا', 'MOBA Cup');
    const msgs = buildExpoMessages(
      [
        { token: 'ExponentPushToken[user_ar_1]', locale: 'ar' },
        { token: 'ExponentPushToken[user_ar_1]', locale: 'ar' },
        { token: 'ExpoPushToken[user_en_2]', locale: 'en' },
        { token: 'invalid-token', locale: 'en' },
      ],
      payload,
    );
    assert.equal(msgs.length, 2);
    assert.equal(msgs[0]?.title, 'جدول البطولة جاهز الآن!');
    assert.equal(msgs[1]?.title, 'Tournament Bracket is Live!');
    assert.equal(msgs[0]?.data.route, '/tournaments/t-1');
  });

  it('chunks large batches accurately', () => {
    assert.equal(chunkArray(Array.from({ length: 205 }, (_, i) => i), 100).length, 3);
  });

  it('validates broadcast form inputs safely', () => {
    const ok = validateBroadcastInput({
      audience: 'verified',
      titleAr: 'بطولة جديدة فتحت!',
      titleEn: 'New Tournament Open!',
      bodyAr: 'سجل فريقك الآن في بطولة الأسبوع.',
      bodyEn: 'Register your squad now for the weekly cup.',
      route: '/tournaments',
    });
    assert.equal(ok.ok, true);
    assert.deepEqual(
      validateBroadcastInput({
        audience: 'everyone',
        titleAr: 'اختبار',
        titleEn: 'Test',
        bodyAr: 'رسالة تجريبية',
        bodyEn: 'Test body message',
      }),
      { ok: false, error: 'bad_audience' },
    );
    assert.deepEqual(
      validateBroadcastInput({
        audience: 'self',
        titleAr: 'اختبار',
        titleEn: 'Test',
        bodyAr: 'رسالة تجريبية',
        bodyEn: 'Test body message',
        route: 'https://evil.example',
      }),
      { ok: false, error: 'bad_route' },
    );
  });
});
`,
);

writeOut(
  admin,
  'src/features/notifications/dispatcher.ts',
  `import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import {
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
  user_id: string;
  kind: NotificationKind;
  title: LocalizedNotification;
  body: LocalizedNotification;
  route: string | null;
  read_at: string | null;
  push_sent_at: string | null;
  created_at: string;
}

export interface NotificationsDashboardData {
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

    const tokenRes = await db
      .from('push_tokens')
      .select('expo_push_token,locale')
      .in('user_id', uniqueIds)
      .eq('enabled', true);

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
  } else if (audience === 'verified') {
    const { data, error } = await db
      .from('player_verifications')
      .select('user_id')
      .eq('status', 'approved')
      .gt('expires_at', new Date().toISOString());
    if (error) return fail(mapDbError(error) ?? 'unknown');
    targetIds = [...new Set(((data ?? []) as { user_id: string }[]).map((r) => r.user_id))];
  } else {
    const { data, error } = await db.from('profiles').select('id').limit(1000);
    if (error) return fail(mapDbError(error) ?? 'unknown');
    targetIds = [...new Set(((data ?? []) as { id: string }[]).map((r) => r.id))];
  }

  if (!targetIds.length) return ok({ inserted: 0, pushed: 0 });
  const res = await notifyPlayers(db, targetIds, payload);
  return ok(res);
}

export async function loadNotificationsDashboard(db: SupabaseClient): Promise<Result<NotificationsDashboardData>> {
  const [recentRes, tokensRes, totalRes, unreadRes] = await Promise.all([
    db
      .from('notifications')
      .select('id,user_id,kind,title,body,route,read_at,push_sent_at,created_at')
      .order('created_at', { ascending: false })
      .limit(30),
    db.from('push_tokens').select('id', { count: 'exact', head: true }).eq('enabled', true),
    db.from('notifications').select('id', { count: 'exact', head: true }),
    db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
  ]);

  if (recentRes.error) {
    const msg = (recentRes.error.message ?? '').toLowerCase();
    if (msg.includes('does not exist') || msg.includes('schema cache')) {
      return ok({
        recent: [],
        activeTokensCount: 0,
        totalSentCount: 0,
        unreadCount: 0,
        migrationReady: false,
      });
    }
    return fail(mapDbError(recentRes.error) ?? 'unknown');
  }

  return ok({
    recent: (recentRes.data ?? []) as NotificationLogRow[],
    activeTokensCount: tokensRes.count ?? 0,
    totalSentCount: totalRes.count ?? 0,
    unreadCount: unreadRes.count ?? 0,
    migrationReady: true,
  });
}
`,
);

writeOut(
  admin,
  'src/features/notifications/actions.ts',
  `'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { sendBroadcastNotification } from './dispatcher';
import { validateBroadcastInput } from './domain/notifications';

function go(params: Record<string, string>): never {
  redirect(\`/notifications?\${new URLSearchParams(params).toString()}\`);
}

export async function sendBroadcastAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const parsed = validateBroadcastInput({
    audience: String(fd.get('audience') ?? 'self'),
    titleAr: String(fd.get('title_ar') ?? ''),
    titleEn: String(fd.get('title_en') ?? ''),
    bodyAr: String(fd.get('body_ar') ?? ''),
    bodyEn: String(fd.get('body_en') ?? ''),
    route: String(fd.get('route') ?? ''),
  });
  if (!parsed.ok) go({ error: parsed.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const res = await sendBroadcastNotification(db, user.id, parsed.data.audience, parsed.data.payload);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/notifications');
  go({ notice: 'sent' });
}
`,
);

writeOut(
  admin,
  'src/app/(dashboard)/notifications/loading.tsx',
  `export default function NotificationsLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="card-plain h-20 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
      </div>
      <div className="card-plain h-72 w-full" />
    </div>
  );
}
`,
);

writeOut(
  admin,
  'src/app/(dashboard)/notifications/page.tsx',
  `import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import { sendBroadcastAction } from '@/features/notifications/actions';
import {
  loadNotificationsDashboard,
  type NotificationsDashboardData,
} from '@/features/notifications/dispatcher';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function NotificationsAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const notice = typeof sp.notice === 'string' ? sp.notice : null;
  const error = typeof sp.error === 'string' ? sp.error : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const loaded = await loadNotificationsDashboard(db);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? \`تعذر تحميل سجل الإشعارات: \${loaded.error}\` : \`Failed to load notifications: \${loaded.error}\`}
      </div>
    );
  }

  const dashboard: NotificationsDashboardData = loaded.${resultProp};
  const { recent, activeTokensCount, totalSentCount, unreadCount, migrationReady } = dashboard;

  return (
    <div className="space-y-8">
      <div className="card-highlight flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">MOBA PRO PUSH ENGINE</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            {isAr ? 'مركز الإشعارات اللحظية والبث العام' : 'Push Notifications & Broadcast Center'}
          </h1>
          <p className="mt-1 text-sm text-purple-100/90">
            {isAr
              ? 'يتم إرسال إشعارات تلقائية عند قبول التوثيق وتوليد جداول البطولات والرد على الدعم، ويمكنك إرسال إعلان فوري من هنا.'
              : 'Automatic alerts trigger on verification, brackets, matches & support replies — plus instant announcements below.'}
          </p>
        </div>
      </div>

      {!migrationReady ? (
        <div className="rounded-xl border border-gold/50 bg-gold/10 p-4 text-sm text-gold-hi">
          {isAr
            ? 'تنبيه: شغّل ملف supabase/migrations/014_push_notifications.sql في Supabase SQL Editor لتفعيل جداول الإشعارات.'
            : 'Notice: Run supabase/migrations/014_push_notifications.sql in Supabase SQL Editor to enable notifications tables.'}
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? 'تم إرسال الإشعار بنجاح!' : 'Notification sent successfully!'}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? \`تعذر الإرسال: \${error}\` : \`Failed to send: \${error}\`}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatKpiCard
          title={isAr ? 'أجهزة Expo Push النشطة' : 'Active Push Devices'}
          value={activeTokensCount}
          accent="gold"
        />
        <StatKpiCard
          title={isAr ? 'إجمالي الإشعارات المرسلة' : 'Total Sent Notifications'}
          value={totalSentCount}
          accent="purple"
        />
        <StatKpiCard
          title={isAr ? 'إشعارات غير مقروءة' : 'Unread In-App Alerts'}
          value={unreadCount}
          accent="green"
        />
      </section>

      <section className="card p-6">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? '+ إرسال إعلان أو إشعار فوري' : '+ Send Announcement / Test Push'}
        </h2>
        <form action={sendBroadcastAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'الجمهور المستهدف' : 'Target Audience'}
            </label>
            <select
              name="audience"
              defaultValue="self"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            >
              <option value="self">{isAr ? 'حسابي فقط (إشعار تجريبي)' : 'My Account Only (Test)'}</option>
              <option value="verified">{isAr ? 'اللاعبون الموثقون موسمياً فقط' : 'Verified Players Only'}</option>
              <option value="all">{isAr ? 'جميع اللاعبين المسجلين' : 'All Registered Players'}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              {isAr ? 'مسار الفتح داخل التطبيق (اختياري)' : 'In-App Route (optional)'}
            </label>
            <select
              name="route"
              defaultValue="/tournaments"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            >
              <option value="/tournaments">/tournaments (البطولات)</option>
              <option value="/missions">/missions (مهام الـ XP)</option>
              <option value="/lfg">/lfg (البحث عن لاعبين)</option>
              <option value="/account/verify">/account/verify (التوثيق)</option>
              <option value="">بدون مسار محدد</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'العنوان (عربي)' : 'Title (AR)'}</label>
            <input
              name="title_ar"
              required
              placeholder="بطولة MOBA PRO الجديدة فتحت!"
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'العنوان (إنجليزي)' : 'Title (EN)'}</label>
            <input
              name="title_en"
              required
              placeholder="New MOBA PRO Tournament Open!"
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'نص الإشعار (عربي)' : 'Message (AR)'}</label>
            <textarea
              name="body_ar"
              required
              rows={2}
              placeholder="التسجيل متاح الآن لفرق 5v5 وجوائز الموسم..."
              className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{isAr ? 'نص الإشعار (إنجليزي)' : 'Message (EN)'}</label>
            <textarea
              name="body_en"
              required
              rows={2}
              placeholder="Registration is now live for 5v5 squads..."
              className="ltr-term w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <button type="submit" className="btn-gold">
              {isAr ? 'إرسال الإشعار الآن' : 'Dispatch Notification'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-ink">
          {isAr ? 'آخر الإشعارات المرسلة' : 'Recent Notifications Log'}
        </h2>
        {recent.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'لا توجد إشعارات مسجلة بعد.' : 'No notifications sent yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {recent.map((n) => (
              <div key={n.id} className="card-plain flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{isAr ? n.title.ar : n.title.en}</p>
                  <p className="mt-0.5 text-xs text-muted">{isAr ? n.body.ar : n.body.en}</p>
                  <p className="ltr-term mt-1 text-[11px] text-faint">
                    {n.kind} • {new Date(n.created_at).toLocaleString()} {n.route ? \`• \${n.route}\` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill tone={n.push_sent_at ? 'gold' : 'muted'}>
                    {n.push_sent_at ? 'Push ✓' : 'In-App'}
                  </StatusPill>
                  <StatusPill tone={n.read_at ? 'win' : 'purple'}>
                    {n.read_at ? (isAr ? 'مقروء' : 'Read') : isAr ? 'جديد' : 'Unread'}
                  </StatusPill>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
`,
);

// Wire auto-notifications into Admin verifications, tournaments & support actions
const verActionsPath = join(admin, 'src/features/verifications/actions.ts');
let verActions = readFileSync(verActionsPath, 'utf8');
if (!verActions.includes('verificationApprovedPayload')) {
  verActions = verActions
    .replace(
      "import { approveVerification, rejectVerification } from './repository';",
      "import { notifyPlayer } from '@/features/notifications/dispatcher';\nimport { verificationApprovedPayload, verificationRejectedPayload } from '@/features/notifications/domain/notifications';\nimport { approveVerification, rejectVerification } from './repository';",
    )
    .replace(
      "  revalidatePath('/verifications');\n  redirect(backTo(fd, { notice: 'approved' }));",
      "  const { data: vRow } = await db.from('player_verifications').select('user_id').eq('id', id).maybeSingle();\n  if (vRow?.user_id) await notifyPlayer(db, String(vRow.user_id), verificationApprovedPayload());\n  revalidatePath('/verifications');\n  redirect(backTo(fd, { notice: 'approved' }));",
    )
    .replace(
      "  revalidatePath('/verifications');\n  redirect(backTo(fd, { notice: 'rejected' }));",
      "  const { data: vRow } = await db.from('player_verifications').select('user_id').eq('id', id).maybeSingle();\n  if (vRow?.user_id) await notifyPlayer(db, String(vRow.user_id), verificationRejectedPayload(reason.reason));\n  revalidatePath('/verifications');\n  redirect(backTo(fd, { notice: 'rejected' }));",
    );
  writeFileSync(verActionsPath, verActions, 'utf8');
  console.log('[ok] apps/admin/src/features/verifications/actions.ts wired to push notifications');
}

const tourActionsPath = join(admin, 'src/features/tournaments/actions.ts');
let tourActions = readFileSync(tourActionsPath, 'utf8');
if (!tourActions.includes('tournamentBracketReadyPayload')) {
  tourActions = tourActions
    .replace(
      "import {\n  createTournament,",
      "import { notifyPlayers } from '@/features/notifications/dispatcher';\nimport { matchResolvedPayload, tournamentBracketReadyPayload } from '@/features/notifications/domain/notifications';\nimport {\n  createTournament,",
    )
    .replace(
      "  revalidatePath('/tournaments');\n  go({ notice: 'bracket_generated' });",
      "  const [tRes, rRes] = await Promise.all([\n    db.from('tournaments').select('title').eq('id', id).maybeSingle(),\n    db.from('tournament_registrations').select('user_id').eq('tournament_id', id).eq('status', 'registered'),\n  ]);\n  const tourUsers = ((rRes.data ?? []) as { user_id: string }[]).map((r) => r.user_id);\n  const tourTitle = (tRes.data?.title ?? {}) as { ar?: string; en?: string };\n  await notifyPlayers(db, tourUsers, tournamentBracketReadyPayload(id, tourTitle.ar ?? 'البطولة', tourTitle.en ?? 'Tournament'));\n  revalidatePath('/tournaments');\n  go({ notice: 'bracket_generated' });",
    )
    .replace(
      "  revalidatePath('/tournaments');\n  go({ notice: 'match_resolved' });",
      "  const [mRes, rRes] = await Promise.all([\n    db.from('tournament_matches').select('tournament_id').eq('id', matchId).maybeSingle(),\n    db.from('tournament_registrations').select('user_id').in('id', [participantA, participantB]),\n  ]);\n  const matchUsers = ((rRes.data ?? []) as { user_id: string }[]).map((r) => r.user_id);\n  await notifyPlayers(db, matchUsers, matchResolvedPayload(mRes.data?.tournament_id ? String(mRes.data.tournament_id) : '', scoreA, scoreB));\n  revalidatePath('/tournaments');\n  go({ notice: 'match_resolved' });",
    );
  writeFileSync(tourActionsPath, tourActions, 'utf8');
  console.log('[ok] apps/admin/src/features/tournaments/actions.ts wired to push notifications');
}

const supActionsPath = join(admin, 'src/features/support/actions.ts');
let supActions = readFileSync(supActionsPath, 'utf8');
if (!supActions.includes('supportReplyPayload')) {
  supActions = supActions
    .replace(
      "import { replyToSupportTicket, updateSupportTicketMeta } from './repository';",
      "import { notifyPlayer } from '@/features/notifications/dispatcher';\nimport { supportReplyPayload } from '@/features/notifications/domain/notifications';\nimport { replyToSupportTicket, updateSupportTicketMeta } from './repository';",
    )
    .replace(
      "  revalidatePath('/support');\n  backTo(fd, { notice: 'replied' });",
      "  const { data: tRow } = await db.from('support_tickets').select('user_id,subject').eq('id', ticketId).maybeSingle();\n  if (tRow?.user_id) await notifyPlayer(db, String(tRow.user_id), supportReplyPayload(ticketId, String(tRow.subject ?? '')));\n  revalidatePath('/support');\n  backTo(fd, { notice: 'replied' });",
    );
  writeFileSync(supActionsPath, supActions, 'utf8');
  console.log('[ok] apps/admin/src/features/support/actions.ts wired to push notifications');
}

// Wire /notifications into Admin NavLinks, layout, and i18n
const navPath = join(admin, 'src/components/NavLinks.tsx');
let navTxt = readFileSync(navPath, 'utf8');
if (!navTxt.includes('notifications:')) {
  navTxt = navTxt
    .replace('import { BadgeCheck,', 'import { BadgeCheck, Bell,')
    .replace('support: MessageSquare,', 'support: MessageSquare,\n  notifications: Bell,');
  writeFileSync(navPath, navTxt, 'utf8');
  console.log('[ok] apps/admin/src/components/NavLinks.tsx updated');
}

function addAdminNavKey(filePath, entry) {
  const txt = readFileSync(filePath, 'utf8');
  const next = txt.replace(/(nav\s*:\s*\{)([^}]*)(\})/, (whole, open, body, close) => {
    if (/\bnotifications\s*:/.test(body)) return whole;
    const updated = body.replace(/(support\s*:\s*[^,;\r\n]+)[,;]?/, `$1,\n    ${entry}`);
    return open + updated + close;
  });
  writeFileSync(filePath, next, 'utf8');
  console.log(`[ok] ${filePath.replace(root + '\\', '').replace(root + '/', '')} updated`);
}

addAdminNavKey(join(admin, 'src/lib/i18n/ar.ts'), "notifications: 'الإشعارات',");
addAdminNavKey(join(admin, 'src/lib/i18n/en.ts'), "notifications: 'Notifications',");

const idxPath = join(admin, 'src/lib/i18n/index.ts');
if (existsSync(idxPath) && /support\s*:\s*string/.test(readFileSync(idxPath, 'utf8'))) {
  addAdminNavKey(idxPath, 'notifications: string;');
}

const adminLayoutPath = join(admin, 'src/app/(dashboard)/layout.tsx');
let adminLayout = readFileSync(adminLayoutPath, 'utf8');
if (!adminLayout.includes("href: '/notifications'")) {
  adminLayout = adminLayout.replace(
    "{ key: 'support' as const, href: '/support', label: t.nav.support },",
    "{ key: 'support' as const, href: '/support', label: t.nav.support },\n    { key: 'notifications' as const, href: '/notifications', label: t.nav.notifications },",
  );
  writeFileSync(adminLayoutPath, adminLayout, 'utf8');
  console.log('[ok] apps/admin/src/app/(dashboard)/layout.tsx updated');
}

// ===========================================================================
// PART C: MOBILE NOTIFICATIONS INBOX, REALTIME & PUSH SYNC (/notifications)
// ===========================================================================

writeOut(
  mobile,
  'src/domain/notifications/rules.ts',
  `export type NotificationKind =
  | 'verification_approved'
  | 'verification_rejected'
  | 'payment_approved'
  | 'payment_rejected'
  | 'tournament_bracket_ready'
  | 'match_resolved'
  | 'support_reply'
  | 'announcement';

export interface NotificationLocalized {
  ar: string;
  en: string;
}

export interface InAppNotificationItem {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: NotificationLocalized;
  body: NotificationLocalized;
  route: string | null;
  readAt: string | null;
  pushSentAt: string | null;
  createdAt: string;
}

export const EXPO_TOKEN_REGEX = /^(ExponentPushToken|ExpoPushToken)\\[[A-Za-z0-9_-]+\\]$/;
const SAFE_ROUTE_REGEX =
  /^\\/(tournaments|teams|lfg|missions|support|account|hero|items|builds|draft|counters|stores)(\\/[a-zA-Z0-9_-]+)?$/;

export function isValidExpoPushToken(raw: string): boolean {
  return EXPO_TOKEN_REGEX.test(raw.trim());
}

/** Rejects external URLs or malformed routes so notification taps never escape app routes. */
export function sanitizeNotificationRoute(route: string | null | undefined): string | null {
  if (!route) return null;
  const trimmed = route.trim();
  return SAFE_ROUTE_REGEX.test(trimmed) ? trimmed : null;
}

export function countUnreadNotifications(items: readonly Pick<InAppNotificationItem, 'readAt'>[]): number {
  return items.reduce((acc, item) => acc + (item.readAt ? 0 : 1), 0);
}
`,
);

writeOut(
  mobile,
  'src/domain/notifications/__tests__/rules.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  countUnreadNotifications,
  isValidExpoPushToken,
  sanitizeNotificationRoute,
} from '../rules';

describe('mobile notifications domain', () => {
  it('validates Expo push tokens accurately', () => {
    assert.equal(isValidExpoPushToken('ExponentPushToken[moba_pro_123]'), true);
    assert.equal(isValidExpoPushToken('ExpoPushToken[abc-DEF_9]'), true);
    assert.equal(isValidExpoPushToken('bad_token'), false);
  });

  it('sanitizes notification deep links strictly to safe internal app routes', () => {
    assert.equal(sanitizeNotificationRoute('/tournaments/abc-123'), '/tournaments/abc-123');
    assert.equal(sanitizeNotificationRoute('/account/verify'), '/account/verify');
    assert.equal(sanitizeNotificationRoute('/support/tick_99'), '/support/tick_99');
    assert.equal(sanitizeNotificationRoute('https://evil.example/phish'), null);
    assert.equal(sanitizeNotificationRoute('/tournaments/../admin'), null);
  });

  it('counts unread notifications accurately', () => {
    assert.equal(
      countUnreadNotifications([
        { readAt: null },
        { readAt: '2026-12-16T12:00:00Z' },
        { readAt: null },
      ]),
      2,
    );
  });
});
`,
);

writeOut(
  mobile,
  'src/services/notifications/notificationsService.ts',
  `import { Platform } from 'react-native';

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

  if (error) return [];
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
    .channel(\`notifications:\${userId}\`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: \`user_id=eq.\${userId}\`,
      },
      () => onChange(),
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
`,
);

writeOut(
  mobile,
  'src/app/notifications/index.tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import {
  BadgeCheck,
  Bell,
  CheckCheck,
  CreditCard,
  Headphones,
  Megaphone,
  Swords,
  Trophy,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  countUnreadNotifications,
  type InAppNotificationItem,
  type NotificationKind,
} from '@/domain/notifications/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToMyNotifications,
} from '@/services/notifications/notificationsService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

function iconForKind(kind: NotificationKind) {
  switch (kind) {
    case 'verification_approved':
    case 'verification_rejected':
      return { Icon: BadgeCheck, color: colors.success };
    case 'payment_approved':
    case 'payment_rejected':
      return { Icon: CreditCard, color: colors.goldHighlight };
    case 'tournament_bracket_ready':
      return { Icon: Trophy, color: colors.goldHighlight };
    case 'match_resolved':
      return { Icon: Swords, color: colors.primaryHover };
    case 'support_reply':
      return { Icon: Headphones, color: colors.primaryHover };
    default:
      return { Icon: Megaphone, color: colors.goldHighlight };
  }
}

export default function NotificationsInboxScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['notifications', 'inbox', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchMyNotifications(userId),
  });

  useEffect(() => {
    if (!userId) return;
    return subscribeToMyNotifications(userId, () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    });
  }, [userId, qc]);

  const items = query.data ?? [];
  const unread = countUnreadNotifications(items);

  const handleOpen = async (item: InAppNotificationItem) => {
    if (!item.readAt) {
      void markNotificationRead(item.id).then(() => {
        void qc.invalidateQueries({ queryKey: ['notifications'] });
      });
    }
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    if (item.route) {
      router.push(item.route as Href);
    }
  };

  const handleMarkAll = async () => {
    if (!unread) return;
    setBusy(true);
    try {
      await markAllNotificationsRead();
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.invalidateQueries({ queryKey: ['notifications'] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'الإشعارات اللحظية' : 'Notifications'}
            subtitle={
              unread > 0
                ? isAr ? \`لديك \${unread} إشعار غير مقروء\` : \`\${unread} unread notification(s)\`
                : isAr ? 'كل التحديثات مقروءة' : 'You are all caught up'
            }
            accessory={
              unread > 0 ? (
                <Pressable onPress={() => void handleMarkAll()} disabled={busy} style={styles.markAllBtn}>
                  <CheckCheck size={15} color={colors.goldHighlight} />
                  <Text style={styles.markAllText}>{isAr ? 'قراءة الكل' : 'Read All'}</Text>
                </Pressable>
              ) : undefined
            }
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.bellWrap}>
                <Bell size={20} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'تنبيهات MOBA PRO المباشرة' : 'MOBA PRO Live Alerts'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'تصلك هنا لحظياً نتائج التوثيق الموسمي، جداول البطولات، وردود فريق الدعم الفني.'
                    : 'Instant updates for seasonal verification, tournament brackets, matches & support replies.'}
                </Text>
              </View>
            </View>
            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول لاستلام إشعاراتك' : 'Sign in to view notifications'}
                variant="gold"
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : null}
          </GradientCard>

          {userId ? (
            query.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : items.length === 0 ? (
              <GradientCard contentStyle={styles.centerBox}>
                <Bell size={30} color={colors.textSecondary} />
                <Text style={styles.emptyTitle}>{isAr ? 'لا توجد إشعارات بعد' : 'No notifications yet'}</Text>
                <Text style={styles.muted}>
                  {isAr
                    ? 'عندما يقبل الأدمن توثيقك أو تبدأ بطولتك أو يصلك رد من الدعم، سيظهر هنا فوراً.'
                    : 'Verification updates, bracket draws and support replies will show up here instantly.'}
                </Text>
              </GradientCard>
            ) : (
              items.map((item, idx) => {
                const { Icon, color } = iconForKind(item.kind);
                const isUnread = !item.readAt;
                return (
                  <Animated.View key={item.id} entering={FadeInDown.delay(idx * 35).duration(220)}>
                    <Pressable
                      onPress={() => void handleOpen(item)}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <GradientCard contentStyle={[styles.itemCard, isUnread && styles.itemUnread]}>
                        <View style={styles.itemRow}>
                          <View style={[styles.kindIcon, { borderColor: color }]}>
                            <Icon size={18} color={color} />
                          </View>
                          <View style={styles.flex}>
                            <View style={styles.titleLine}>
                              <Text style={styles.itemTitle}>{isAr ? item.title.ar : item.title.en}</Text>
                              {isUnread ? <View style={styles.unreadDot} /> : null}
                            </View>
                            <Text style={styles.itemBody}>{isAr ? item.body.ar : item.body.en}</Text>
                            <Text style={styles.timeText}>
                              {new Date(item.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-GB')}
                            </Text>
                          </View>
                        </View>
                      </GradientCard>
                    </Pressable>
                  </Animated.View>
                );
              })
            )
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
  },
  markAllText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bellWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  itemCard: { padding: spacing.md },
  itemUnread: { borderWidth: 1, borderColor: 'rgba(245,158,11,0.5)' },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kindIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  itemTitle: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.black, textAlign: 'left' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.goldHighlight },
  itemBody: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18, marginTop: 3, textAlign: 'left' },
  timeText: { color: colors.textMuted, fontSize: 10, marginTop: 6, textAlign: 'left' },
});
`,
);

// Wire /notifications into Mobile _layout.tsx & compete.tsx
const mobLayoutPath = join(mobile, 'src/app/_layout.tsx');
if (existsSync(mobLayoutPath)) {
  const txt = readFileSync(mobLayoutPath, 'utf8');
  if (!txt.includes('name="notifications/index"')) {
    writeFileSync(
      mobLayoutPath,
      txt.replace(
        `<Stack.Screen name="support/[id]" options={{ animation: 'slide_from_right' }} />`,
        `<Stack.Screen name="support/[id]" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="notifications/index" options={{ animation: 'slide_from_right' }} />`,
      ),
      'utf8',
    );
    console.log('[ok] apps/mobile/src/app/_layout.tsx updated');
  }
}

const competePath = join(mobile, 'src/app/(tabs)/compete.tsx');
if (existsSync(competePath)) {
  const txt = readFileSync(competePath, 'utf8');
  if (!txt.includes("'/notifications'")) {
    const updated = txt.replace(
      /(onPress=\{\(\) => router\.push\('\/support' as Href\)\}\s*\/>)/,
      `$1
            <GradientButton
              label={isAr ? 'الإشعارات والتنبيهات اللحظية' : 'Live Notifications Inbox'}
              variant="primary"
              onPress={() => router.push('/notifications' as Href)}
            />`,
    );
    writeFileSync(competePath, updated, 'utf8');
    console.log('[ok] apps/mobile/src/app/(tabs)/compete.tsx updated');
  }
}

console.log('\n=== [1/2] Testing & Typechecking Admin ===');
execSync('npm --prefix apps/admin test', { stdio: 'inherit' });
execSync('npm --prefix apps/admin run typecheck', { stdio: 'inherit' });

console.log('\n=== [2/2] Testing & Typechecking Mobile ===');
execSync('npm --prefix apps/mobile test', { stdio: 'inherit' });
execSync('npm --prefix apps/mobile run typecheck', { stdio: 'inherit' });

console.log('\nTASK 5 COMPLETE! Push Engine, Auto-Triggers, Migration 014 & Mobile Inbox are green.');