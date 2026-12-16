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
// PART A: ADMIN DASHBOARD (/support)
// ===========================================================================

writeOut(
  admin,
  'src/features/support/domain/support.ts',
  `export const SUPPORT_CATEGORIES = ['account', 'verification', 'payment', 'tournament', 'bug', 'other'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_STATUSES = ['open', 'in_progress', 'awaiting_user', 'resolved', 'closed'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export type SupportStatusFilter = SupportStatus | 'all';

export const SUPPORT_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const REPLY_MIN = 1;
export const REPLY_MAX = 2000;

export function parseSupportStatusFilter(raw: string | undefined): SupportStatusFilter {
  if (!raw || raw === 'all') return 'all';
  return (SUPPORT_STATUSES as readonly string[]).includes(raw) ? (raw as SupportStatus) : 'open';
}

export function validateStaffReply(
  rawBody: string,
  rawNextStatus: string,
): { ok: true; body: string; nextStatus: SupportStatus } | { ok: false; error: 'bad_reply' | 'bad_status' } {
  const body = rawBody.trim();
  if (body.length < REPLY_MIN || body.length > REPLY_MAX) {
    return { ok: false, error: 'bad_reply' };
  }
  if (!(SUPPORT_STATUSES as readonly string[]).includes(rawNextStatus)) {
    return { ok: false, error: 'bad_status' };
  }
  return { ok: true, body, nextStatus: rawNextStatus as SupportStatus };
}

export function validateTicketMetaUpdate(
  rawStatus: string,
  rawPriority: string,
): { ok: true; status: SupportStatus; priority: SupportPriority } | { ok: false; error: 'bad_status' | 'bad_priority' } {
  if (!(SUPPORT_STATUSES as readonly string[]).includes(rawStatus)) {
    return { ok: false, error: 'bad_status' };
  }
  if (!(SUPPORT_PRIORITIES as readonly string[]).includes(rawPriority)) {
    return { ok: false, error: 'bad_priority' };
  }
  return { ok: true, status: rawStatus as SupportStatus, priority: rawPriority as SupportPriority };
}
`,
);

writeOut(
  admin,
  'src/features/support/domain/support.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseSupportStatusFilter,
  REPLY_MAX,
  validateStaffReply,
  validateTicketMetaUpdate,
} from './support';

describe('admin support tickets domain', () => {
  it('parses status filter safely', () => {
    assert.equal(parseSupportStatusFilter(undefined), 'all');
    assert.equal(parseSupportStatusFilter('all'), 'all');
    assert.equal(parseSupportStatusFilter('awaiting_user'), 'awaiting_user');
    assert.equal(parseSupportStatusFilter('invalid'), 'open');
  });

  it('validates staff reply length and target status', () => {
    assert.deepEqual(validateStaffReply('   ', 'awaiting_user'), { ok: false, error: 'bad_reply' });
    assert.deepEqual(validateStaffReply('x'.repeat(REPLY_MAX + 1), 'awaiting_user'), { ok: false, error: 'bad_reply' });
    assert.deepEqual(validateStaffReply('Checked your receipt', 'invalid'), { ok: false, error: 'bad_status' });
    assert.deepEqual(validateStaffReply('  Done, verified!  ', 'resolved'), {
      ok: true,
      body: 'Done, verified!',
      nextStatus: 'resolved',
    });
  });

  it('validates ticket status and priority updates', () => {
    assert.deepEqual(validateTicketMetaUpdate('in_progress', 'high'), {
      ok: true,
      status: 'in_progress',
      priority: 'high',
    });
    assert.deepEqual(validateTicketMetaUpdate('bad', 'normal'), { ok: false, error: 'bad_status' });
    assert.deepEqual(validateTicketMetaUpdate('open', 'critical'), { ok: false, error: 'bad_priority' });
  });
});
`,
);

writeOut(
  admin,
  'src/features/support/repository.ts',
  `import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';

import type {
  SupportCategory,
  SupportPriority,
  SupportStatus,
  SupportStatusFilter,
} from './domain/support';

export interface SupportTicketRow {
  id: string;
  user_id: string;
  category: SupportCategory;
  subject: string;
  status: SupportStatus;
  priority: SupportPriority;
  related_payment_order_id: string | null;
  related_tournament_id: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

export interface SupportMessageRow {
  id: string;
  ticket_id: string;
  author_id: string;
  is_staff: boolean;
  body: string;
  created_at: string;
}

export interface SupportDashboardData {
  tickets: SupportTicketRow[];
  messagesByTicket: Map<string, SupportMessageRow[]>;
  authorNames: Map<string, string>;
  counts: Record<SupportStatus, number>;
}

export async function loadSupportDashboard(
  db: SupabaseClient,
  statusFilter: SupportStatusFilter,
): Promise<Result<SupportDashboardData>> {
  let ticketsQuery = db
    .from('support_tickets')
    .select('id,user_id,category,subject,status,priority,related_payment_order_id,related_tournament_id,assigned_to,created_at,updated_at,closed_at')
    .order('updated_at', { ascending: false })
    .limit(50);

  if (statusFilter !== 'all') {
    ticketsQuery = ticketsQuery.eq('status', statusFilter);
  }

  const [ticketsRes, allStatusesRes] = await Promise.all([
    ticketsQuery,
    db.from('support_tickets').select('status'),
  ]);

  if (ticketsRes.error) return fail(mapDbError(ticketsRes.error) ?? 'unknown');

  const tickets = (ticketsRes.data ?? []) as SupportTicketRow[];
  const counts: Record<SupportStatus, number> = {
    open: 0,
    in_progress: 0,
    awaiting_user: 0,
    resolved: 0,
    closed: 0,
  };
  for (const r of (allStatusesRes.data ?? []) as { status: SupportStatus }[]) {
    if (r.status in counts) counts[r.status] += 1;
  }

  const ticketIds = tickets.map((t) => t.id);
  const messagesRes = ticketIds.length
    ? await db
        .from('support_ticket_messages')
        .select('id,ticket_id,author_id,is_staff,body,created_at')
        .in('ticket_id', ticketIds)
        .order('created_at', { ascending: true })
    : { data: [] };

  const messages = (messagesRes.data ?? []) as SupportMessageRow[];
  const messagesByTicket = new Map<string, SupportMessageRow[]>();
  for (const m of messages) {
    const list = messagesByTicket.get(m.ticket_id) ?? [];
    list.push(m);
    messagesByTicket.set(m.ticket_id, list);
  }

  const userIds = [
    ...new Set([
      ...tickets.map((t) => t.user_id),
      ...messages.map((m) => m.author_id),
    ]),
  ];
  const profilesRes = userIds.length
    ? await db.from('profiles').select('id,display_name').in('id', userIds)
    : { data: [] };

  const authorNames = new Map(
    ((profilesRes.data ?? []) as { id: string; display_name: string | null }[]).map((p) => [
      p.id,
      p.display_name?.trim() || 'Player',
    ]),
  );

  return ok({ tickets, messagesByTicket, authorNames, counts });
}

export async function replyToSupportTicket(
  db: SupabaseClient,
  ticketId: string,
  adminId: string,
  body: string,
  nextStatus: SupportStatus,
): Promise<Result<void>> {
  const msgRes = await db.from('support_ticket_messages').insert({
    ticket_id: ticketId,
    author_id: adminId,
    body,
  });
  if (msgRes.error) return fail(mapDbError(msgRes.error) ?? 'unknown');

  const updRes = await db
    .from('support_tickets')
    .update({
      status: nextStatus,
      assigned_to: adminId,
      closed_at: nextStatus === 'closed' ? new Date().toISOString() : null,
    })
    .eq('id', ticketId);
  return updRes.error ? fail(mapDbError(updRes.error) ?? 'unknown') : ok(undefined);
}

export async function updateSupportTicketMeta(
  db: SupabaseClient,
  ticketId: string,
  adminId: string,
  status: SupportStatus,
  priority: SupportPriority,
): Promise<Result<void>> {
  const { error } = await db
    .from('support_tickets')
    .update({
      status,
      priority,
      assigned_to: adminId,
      closed_at: status === 'closed' ? new Date().toISOString() : null,
    })
    .eq('id', ticketId);
  return error ? fail(mapDbError(error) ?? 'unknown') : ok(undefined);
}
`,
);

writeOut(
  admin,
  'src/features/support/actions.ts',
  `'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { validateStaffReply, validateTicketMetaUpdate } from './domain/support';
import { replyToSupportTicket, updateSupportTicketMeta } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function backTo(fd: FormData, extra: Record<string, string>): never {
  const status = String(fd.get('filter_status') ?? '');
  const params = new URLSearchParams();
  if (status && /^[a-z_]+$/.test(status)) params.set('status', status);
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  redirect(\`/support?\${params.toString()}\`);
}

export async function replySupportTicketAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const ticketId = String(fd.get('ticket_id') ?? '');
  if (!UUID.test(ticketId)) backTo(fd, { error: 'invalid_ticket' });

  const checked = validateStaffReply(String(fd.get('body') ?? ''), String(fd.get('next_status') ?? 'awaiting_user'));
  if (!checked.ok) backTo(fd, { error: checked.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await replyToSupportTicket(db, ticketId, user.id, checked.body, checked.nextStatus);
  if (!res.ok) backTo(fd, { error: res.error });

  revalidatePath('/support');
  backTo(fd, { notice: 'replied' });
}

export async function updateSupportTicketAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const ticketId = String(fd.get('ticket_id') ?? '');
  if (!UUID.test(ticketId)) backTo(fd, { error: 'invalid_ticket' });

  const checked = validateTicketMetaUpdate(String(fd.get('status') ?? ''), String(fd.get('priority') ?? ''));
  if (!checked.ok) backTo(fd, { error: checked.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await updateSupportTicketMeta(db, ticketId, user.id, checked.status, checked.priority);
  if (!res.ok) backTo(fd, { error: res.error });

  revalidatePath('/support');
  backTo(fd, { notice: 'updated' });
}
`,
);

writeOut(
  admin,
  'src/app/(dashboard)/support/loading.tsx',
  `export default function SupportLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="card-plain h-20 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
      </div>
      <div className="card-plain h-80 w-full" />
    </div>
  );
}
`,
);

writeOut(
  admin,
  'src/app/(dashboard)/support/page.tsx',
  `import Link from 'next/link';
import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import { replySupportTicketAction, updateSupportTicketAction } from '@/features/support/actions';
import {
  parseSupportStatusFilter,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  type SupportStatus,
  type SupportStatusFilter,
} from '@/features/support/domain/support';
import { loadSupportDashboard, type SupportDashboardData } from '@/features/support/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const FILTER_TABS: readonly { key: SupportStatusFilter; ar: string; en: string }[] = [
  { key: 'all', ar: 'الكل', en: 'All' },
  { key: 'open', ar: 'مفتوحة', en: 'Open' },
  { key: 'in_progress', ar: 'قيد المعالجة', en: 'In Progress' },
  { key: 'awaiting_user', ar: 'بانتظار اللاعب', en: 'Awaiting User' },
  { key: 'resolved', ar: 'تم الحل', en: 'Resolved' },
  { key: 'closed', ar: 'مغلقة', en: 'Closed' },
];

function toneForStatus(status: SupportStatus): 'live' | 'gold' | 'win' | 'purple' | 'muted' {
  switch (status) {
    case 'open':
      return 'live';
    case 'in_progress':
      return 'purple';
    case 'awaiting_user':
      return 'gold';
    case 'resolved':
      return 'win';
    default:
      return 'muted';
  }
}

export default async function SupportAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const statusFilter = parseSupportStatusFilter(typeof sp.status === 'string' ? sp.status : undefined);
  const notice = typeof sp.notice === 'string' ? sp.notice : null;
  const error = typeof sp.error === 'string' ? sp.error : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const loaded = await loadSupportDashboard(db, statusFilter);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? \`تعذر تحميل تذاكر الدعم: \${loaded.error}\` : \`Failed to load support tickets: \${loaded.error}\`}
      </div>
    );
  }

  const dashboard: SupportDashboardData = loaded.${resultProp};
  const { tickets, messagesByTicket, authorNames, counts } = dashboard;

  return (
    <div className="space-y-8">
      <div className="card-highlight flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">MOBA PRO SUPPORT DESK</p>
          <h1 className="font-display mt-1 text-2xl font-bold text-white">
            {isAr ? 'مركز الدعم الفني وتذاكر اللاعبين' : 'Player Support & Tickets Desk'}
          </h1>
          <p className="mt-1 text-sm text-purple-100/90">
            {isAr
              ? 'الرد المباشر على تذاكر اللاعبين المرتبطة بالتوثيق والمدفوعات والبطولات.'
              : 'Respond to player tickets linked to verification, payments, and tournaments.'}
          </p>
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? \`تم حفظ التحديث بنجاح (\${notice})\` : \`Saved successfully (\${notice})\`}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? \`تعذر تنفيذ العملية: \${error}\` : \`Action failed: \${error}\`}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatKpiCard title={isAr ? 'تذاكر مفتوحة' : 'Open Tickets'} value={counts.open} accent={counts.open > 0 ? 'red' : 'purple'} />
        <StatKpiCard title={isAr ? 'قيد المعالجة' : 'In Progress'} value={counts.in_progress} accent="purple" />
        <StatKpiCard title={isAr ? 'بانتظار رد اللاعب' : 'Awaiting User'} value={counts.awaiting_user} accent="gold" />
        <StatKpiCard title={isAr ? 'تم حلها / مغلقة' : 'Resolved & Closed'} value={counts.resolved + counts.closed} accent="green" />
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={tab.key === 'all' ? '/support' : \`/support?status=\${tab.key}\`}
              className={
                active
                  ? 'rounded-full border border-gold bg-primary/20 px-4 py-1.5 text-xs font-bold text-gold-hi'
                  : 'rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-semibold text-muted hover:text-ink'
              }
            >
              {isAr ? tab.ar : tab.en}
            </Link>
          );
        })}
      </div>

      {/* Tickets List */}
      <section className="space-y-5">
        {tickets.length === 0 ? (
          <div className="card-plain p-6 text-sm text-muted">
            {isAr ? 'لا توجد تذاكر دعم في هذا القسم حالياً.' : 'No support tickets in this view.'}
          </div>
        ) : (
          tickets.map((ticket) => {
            const thread = messagesByTicket.get(ticket.id) ?? [];
            const playerName = authorNames.get(ticket.user_id) ?? 'Player';
            return (
              <div key={ticket.id} className={ticket.status === 'open' ? 'card-gold p-5' : 'card-plain p-5'}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-ink">{ticket.subject}</h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {playerName} • <span className="ltr-term">{ticket.category}</span> •{' '}
                      <span className="ltr-term">{new Date(ticket.created_at).toLocaleString()}</span>
                    </p>
                    {ticket.related_payment_order_id || ticket.related_tournament_id ? (
                      <p className="ltr-term mt-1 text-[11px] text-gold-hi">
                        {ticket.related_payment_order_id ? \`Payment: \${ticket.related_payment_order_id} \` : ''}
                        {ticket.related_tournament_id ? \`Tournament: \${ticket.related_tournament_id}\` : ''}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={ticket.priority === 'urgent' || ticket.priority === 'high' ? 'live' : 'muted'}>
                      {ticket.priority}
                    </StatusPill>
                    <StatusPill tone={toneForStatus(ticket.status)}>{ticket.status}</StatusPill>
                  </div>
                </div>

                {/* Status / Priority quick update */}
                <form action={updateSupportTicketAction} className="mt-4 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="ticket_id" value={ticket.id} />
                  <input type="hidden" name="filter_status" value={statusFilter} />
                  <select
                    name="status"
                    defaultValue={ticket.status}
                    className="rounded-xl border border-line bg-surface-deep px-3 py-1.5 text-xs text-ink"
                  >
                    {SUPPORT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    name="priority"
                    defaultValue={ticket.priority}
                    className="rounded-xl border border-line bg-surface-deep px-3 py-1.5 text-xs text-ink"
                  >
                    {SUPPORT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <button type="submit" className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:border-primary">
                    {isAr ? 'تحديث الحالة' : 'Update Meta'}
                  </button>
                </form>

                {/* Conversation Thread */}
                <div className="mt-4 space-y-2 rounded-xl border border-line bg-obsidian/70 p-3">
                  {thread.length === 0 ? (
                    <p className="text-xs text-faint">{isAr ? 'لا توجد رسائل بعد.' : 'No messages yet.'}</p>
                  ) : (
                    thread.map((msg) => (
                      <div
                        key={msg.id}
                        className={
                          msg.is_staff
                            ? 'rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs'
                            : 'rounded-xl border border-primary/25 bg-surface p-3 text-xs'
                        }
                      >
                        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                          <strong className={msg.is_staff ? 'text-gold-hi' : 'text-ink'}>
                            {msg.is_staff
                              ? isAr ? 'فريق دعم MOBA PRO' : 'MOBA PRO Staff'
                              : authorNames.get(msg.author_id) ?? playerName}
                          </strong>
                          <span className="ltr-term">{new Date(msg.created_at).toLocaleString()}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-ink">{msg.body}</p>
                      </div>
                    ))
                  )}
                </div>

                {/* Reply Form */}
                <form action={replySupportTicketAction} className="mt-4 space-y-3">
                  <input type="hidden" name="ticket_id" value={ticket.id} />
                  <input type="hidden" name="filter_status" value={statusFilter} />
                  <textarea
                    name="body"
                    required
                    rows={2}
                    placeholder={isAr ? 'اكتب رد فريق الدعم للاعب...' : 'Write staff reply to the player...'}
                    className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span>{isAr ? 'الحالة بعد الرد:' : 'Status after reply:'}</span>
                      <select
                        name="next_status"
                        defaultValue="awaiting_user"
                        className="rounded-xl border border-line bg-surface-deep px-3 py-1.5 text-xs text-ink"
                      >
                        <option value="awaiting_user">awaiting_user</option>
                        <option value="in_progress">in_progress</option>
                        <option value="resolved">resolved</option>
                        <option value="closed">closed</option>
                      </select>
                    </div>
                    <button type="submit" className="btn-gold text-xs">
                      {isAr ? 'إرسال الرد' : 'Send Reply'}
                    </button>
                  </div>
                </form>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
`,
);

// Wire /support into Admin NavLinks, layout, and i18n
const navPath = join(admin, 'src/components/NavLinks.tsx');
let navTxt = readFileSync(navPath, 'utf8');
if (!navTxt.includes('support:')) {
  navTxt = navTxt
    .replace('import { BadgeCheck,', 'import { BadgeCheck, MessageSquare,')
    .replace('missions: Target,', 'missions: Target,\n  support: MessageSquare,');
  writeFileSync(navPath, navTxt, 'utf8');
  console.log('[ok] apps/admin/src/components/NavLinks.tsx updated');
}

function addAdminNavKey(filePath, entry) {
  const txt = readFileSync(filePath, 'utf8');
  const next = txt.replace(/(nav\s*:\s*\{)([^}]*)(\})/, (whole, open, body, close) => {
    if (/\bsupport\s*:/.test(body)) return whole;
    const updated = body.replace(/(missions\s*:\s*[^,;\r\n]+)[,;]?/, `$1,\n    ${entry}`);
    return open + updated + close;
  });
  writeFileSync(filePath, next, 'utf8');
  console.log(`[ok] ${filePath.replace(root + '\\', '').replace(root + '/', '')} updated`);
}

addAdminNavKey(join(admin, 'src/lib/i18n/ar.ts'), "support: 'الدعم الفني',");
addAdminNavKey(join(admin, 'src/lib/i18n/en.ts'), "support: 'Support',");

const idxPath = join(admin, 'src/lib/i18n/index.ts');
if (existsSync(idxPath) && /missions\s*:\s*string/.test(readFileSync(idxPath, 'utf8'))) {
  addAdminNavKey(idxPath, 'support: string;');
}

const adminLayoutPath = join(admin, 'src/app/(dashboard)/layout.tsx');
let adminLayout = readFileSync(adminLayoutPath, 'utf8');
if (!adminLayout.includes("href: '/support'")) {
  adminLayout = adminLayout.replace(
    "{ key: 'missions' as const, href: '/missions', label: t.nav.missions },",
    "{ key: 'missions' as const, href: '/missions', label: t.nav.missions },\n    { key: 'support' as const, href: '/support', label: t.nav.support },",
  );
  writeFileSync(adminLayoutPath, adminLayout, 'utf8');
  console.log('[ok] apps/admin/src/app/(dashboard)/layout.tsx updated');
}

// ===========================================================================
// PART B: MOBILE APP (/support & /support/[id])
// ===========================================================================

writeOut(
  mobile,
  'src/domain/support/rules.ts',
  `export const SUPPORT_CATEGORIES = ['account', 'verification', 'payment', 'tournament', 'bug', 'other'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_STATUSES = ['open', 'in_progress', 'awaiting_user', 'resolved', 'closed'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const SUPPORT_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_LIMITS = {
  subjectMin: 5,
  subjectMax: 120,
  bodyMin: 1,
  bodyMax: 2000,
  maxOpenTickets: 5,
} as const;

export const SUPPORT_CATEGORY_LABELS: Record<SupportCategory, { ar: string; en: string }> = {
  account: { ar: 'الحساب', en: 'Account' },
  verification: { ar: 'التوثيق الموسمي', en: 'Verification' },
  payment: { ar: 'المدفوعات', en: 'Payment' },
  tournament: { ar: 'البطولات', en: 'Tournament' },
  bug: { ar: 'مشكلة تقنية', en: 'Bug Report' },
  other: { ar: 'أخرى', en: 'Other' },
};

export const SUPPORT_STATUS_LABELS: Record<SupportStatus, { ar: string; en: string }> = {
  open: { ar: 'مفتوحة', en: 'Open' },
  in_progress: { ar: 'قيد المراجعة', en: 'In Progress' },
  awaiting_user: { ar: 'بانتظار ردك', en: 'Awaiting Reply' },
  resolved: { ar: 'تم الحل', en: 'Resolved' },
  closed: { ar: 'مغلقة', en: 'Closed' },
};

export interface SupportTicketItem {
  id: string;
  userId: string;
  category: SupportCategory;
  subject: string;
  status: SupportStatus;
  priority: SupportPriority;
  relatedPaymentOrderId: string | null;
  relatedTournamentId: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface SupportMessageItem {
  id: string;
  ticketId: string;
  authorId: string;
  isStaff: boolean;
  body: string;
  createdAt: string;
}

export interface SupportTicketThread {
  ticket: SupportTicketItem;
  messages: SupportMessageItem[];
}

export interface SupportContextOptions {
  paymentOrders: { id: string; label: string }[];
  tournaments: { id: string; label: string }[];
}

export type SupportFormError = 'bad_category' | 'bad_subject' | 'bad_body';
export type SupportActionError =
  | 'offline'
  | 'signed_out'
  | 'open_limit_reached'
  | 'ticket_closed'
  | 'payment_not_found'
  | 'not_found'
  | 'unknown';

export function isTicketOpen(status: SupportStatus): boolean {
  return status !== 'resolved' && status !== 'closed';
}

export function validateNewTicketInput(input: {
  category: string;
  subject: string;
  body: string;
  relatedPaymentOrderId?: string | null;
  relatedTournamentId?: string | null;
}):
  | {
      ok: true;
      value: {
        category: SupportCategory;
        subject: string;
        body: string;
        relatedPaymentOrderId: string | null;
        relatedTournamentId: string | null;
      };
    }
  | { ok: false; error: SupportFormError } {
  if (!(SUPPORT_CATEGORIES as readonly string[]).includes(input.category)) {
    return { ok: false, error: 'bad_category' };
  }
  const subject = input.subject.trim();
  if (subject.length < SUPPORT_LIMITS.subjectMin || subject.length > SUPPORT_LIMITS.subjectMax) {
    return { ok: false, error: 'bad_subject' };
  }
  const body = input.body.trim();
  if (body.length < SUPPORT_LIMITS.bodyMin || body.length > SUPPORT_LIMITS.bodyMax) {
    return { ok: false, error: 'bad_body' };
  }
  return {
    ok: true,
    value: {
      category: input.category as SupportCategory,
      subject,
      body,
      relatedPaymentOrderId: input.category === 'payment' ? input.relatedPaymentOrderId ?? null : null,
      relatedTournamentId: input.category === 'tournament' ? input.relatedTournamentId ?? null : null,
    },
  };
}

export function validateTicketReply(raw: string): { ok: true; body: string } | { ok: false; error: 'bad_body' } {
  const body = raw.trim();
  if (body.length < SUPPORT_LIMITS.bodyMin || body.length > SUPPORT_LIMITS.bodyMax) {
    return { ok: false, error: 'bad_body' };
  }
  return { ok: true, body };
}

export function mapSupportError(error: { message?: string | null } | null | undefined): SupportActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('open ticket limit reached')) return 'open_limit_reached';
  if (msg.includes('ticket is closed')) return 'ticket_closed';
  if (msg.includes('payment order not found')) return 'payment_not_found';
  if (msg.includes('ticket not found')) return 'not_found';
  return 'unknown';
}
`,
);

writeOut(
  mobile,
  'src/domain/support/__tests__/rules.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isTicketOpen,
  mapSupportError,
  SUPPORT_LIMITS,
  validateNewTicketInput,
  validateTicketReply,
} from '../rules';

describe('mobile support tickets domain', () => {
  it('validates new ticket inputs and scopes linked references by category', () => {
    const valid = validateNewTicketInput({
      category: 'payment',
      subject: '  InstaPay receipt review  ',
      body: '  Uploaded receipt 2 hours ago  ',
      relatedPaymentOrderId: 'ord-1',
      relatedTournamentId: 'tour-ignored',
    });
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.value.subject, 'InstaPay receipt review');
      assert.equal(valid.value.relatedPaymentOrderId, 'ord-1');
      assert.equal(valid.value.relatedTournamentId, null);
    }

    assert.deepEqual(
      validateNewTicketInput({ category: 'bug', subject: 'hi', body: 'details' }),
      { ok: false, error: 'bad_subject' },
    );
    assert.deepEqual(
      validateNewTicketInput({ category: 'bug', subject: 'Crash on start', body: '   ' }),
      { ok: false, error: 'bad_body' },
    );
    assert.deepEqual(
      validateNewTicketInput({ category: 'invalid', subject: 'Valid subject', body: 'Valid body' }),
      { ok: false, error: 'bad_category' },
    );
  });

  it('validates replies, open statuses and error codes', () => {
    assert.deepEqual(validateTicketReply('   '), { ok: false, error: 'bad_body' });
    assert.deepEqual(validateTicketReply('x'.repeat(SUPPORT_LIMITS.bodyMax + 1)), { ok: false, error: 'bad_body' });
    assert.deepEqual(validateTicketReply('  Thanks!  '), { ok: true, body: 'Thanks!' });

    assert.equal(isTicketOpen('open'), true);
    assert.equal(isTicketOpen('awaiting_user'), true);
    assert.equal(isTicketOpen('resolved'), false);
    assert.equal(isTicketOpen('closed'), false);

    assert.equal(mapSupportError({ message: 'open ticket limit reached (5)' }), 'open_limit_reached');
    assert.equal(mapSupportError({ message: 'ticket is closed' }), 'ticket_closed');
    assert.equal(mapSupportError({ message: 'payment order not found' }), 'payment_not_found');
  });
});
`,
);

writeOut(
  mobile,
  'src/services/support/supportService.ts',
  `import {
  mapSupportError,
  type SupportActionError,
  type SupportCategory,
  type SupportContextOptions,
  type SupportMessageItem,
  type SupportPriority,
  type SupportStatus,
  type SupportTicketItem,
  type SupportTicketThread,
} from '@/domain/support/rules';
import { getSupabaseClient } from '@/lib/supabase';

export class SupportActionFailure extends Error {
  constructor(readonly code: SupportActionError) {
    super(code);
    this.name = 'SupportActionFailure';
  }
}

function toTicketItem(row: Record<string, unknown>): SupportTicketItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    category: String(row.category ?? 'other') as SupportCategory,
    subject: String(row.subject ?? ''),
    status: String(row.status ?? 'open') as SupportStatus,
    priority: String(row.priority ?? 'normal') as SupportPriority,
    relatedPaymentOrderId: row.related_payment_order_id ? String(row.related_payment_order_id) : null,
    relatedTournamentId: row.related_tournament_id ? String(row.related_tournament_id) : null,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
    closedAt: row.closed_at ? String(row.closed_at) : null,
  };
}

export async function fetchMySupportTickets(userId: string | null): Promise<SupportTicketItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from('support_tickets')
    .select('id,user_id,category,subject,status,priority,related_payment_order_id,related_tournament_id,created_at,updated_at,closed_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(50);

  if (error) throw new SupportActionFailure(mapSupportError(error));
  return ((data ?? []) as Record<string, unknown>[]).map(toTicketItem);
}

export async function fetchSupportContextOptions(
  userId: string | null,
  isAr: boolean,
): Promise<SupportContextOptions> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return { paymentOrders: [], tournaments: [] };

  const [ordersRes, toursRes] = await Promise.all([
    supabase
      .from('payment_orders')
      .select('id,amount_egp,status,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('tournaments')
      .select('id,title')
      .is('deleted_at', null)
      .neq('status', 'draft')
      .order('starts_at', { ascending: false })
      .limit(10),
  ]);

  const paymentOrders = ((ordersRes.data ?? []) as Record<string, unknown>[]).map((o) => ({
    id: String(o.id),
    label: \`#\${String(o.id).slice(0, 8)} • \${Number(o.amount_egp ?? 0)} EGP (\${String(o.status ?? '')})\`,
  }));

  const tournaments = ((toursRes.data ?? []) as Record<string, unknown>[]).map((t) => {
    const title = (t.title ?? {}) as { ar?: string; en?: string };
    return {
      id: String(t.id),
      label: (isAr ? title.ar : title.en) || title.en || title.ar || 'Tournament',
    };
  });

  return { paymentOrders, tournaments };
}

export async function fetchSupportTicketThread(ticketId: string): Promise<SupportTicketThread | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [ticketRes, msgsRes] = await Promise.all([
    supabase
      .from('support_tickets')
      .select('id,user_id,category,subject,status,priority,related_payment_order_id,related_tournament_id,created_at,updated_at,closed_at')
      .eq('id', ticketId)
      .maybeSingle(),
    supabase
      .from('support_ticket_messages')
      .select('id,ticket_id,author_id,is_staff,body,created_at')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true }),
  ]);

  if (ticketRes.error) throw new SupportActionFailure(mapSupportError(ticketRes.error));
  if (!ticketRes.data) return null;

  const messages: SupportMessageItem[] = ((msgsRes.data ?? []) as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    ticketId: String(m.ticket_id),
    authorId: String(m.author_id),
    isStaff: Boolean(m.is_staff),
    body: String(m.body ?? ''),
    createdAt: String(m.created_at ?? ''),
  }));

  return {
    ticket: toTicketItem(ticketRes.data as Record<string, unknown>),
    messages,
  };
}

export async function createSupportTicket(
  userId: string,
  input: {
    category: SupportCategory;
    subject: string;
    body: string;
    relatedPaymentOrderId: string | null;
    relatedTournamentId: string | null;
  },
): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SupportActionFailure('offline');

  const ticketRes = await supabase
    .from('support_tickets')
    .insert({
      user_id: userId,
      category: input.category,
      subject: input.subject,
      related_payment_order_id: input.relatedPaymentOrderId,
      related_tournament_id: input.relatedTournamentId,
    })
    .select('id')
    .single();

  if (ticketRes.error || !ticketRes.data) {
    throw new SupportActionFailure(mapSupportError(ticketRes.error));
  }
  const ticketId = String((ticketRes.data as { id: string }).id);

  const msgRes = await supabase.from('support_ticket_messages').insert({
    ticket_id: ticketId,
    author_id: userId,
    body: input.body,
  });
  if (msgRes.error) throw new SupportActionFailure(mapSupportError(msgRes.error));

  return ticketId;
}

export async function sendSupportReply(userId: string, ticketId: string, body: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SupportActionFailure('offline');

  const { error } = await supabase.from('support_ticket_messages').insert({
    ticket_id: ticketId,
    author_id: userId,
    body,
  });
  if (error) throw new SupportActionFailure(mapSupportError(error));
}

export async function closeMySupportTicket(ticketId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SupportActionFailure('offline');

  const { error } = await supabase.rpc('close_my_ticket', { p_ticket_id: ticketId });
  if (error) throw new SupportActionFailure(mapSupportError(error));
}
`,
);

writeOut(
  mobile,
  'src/app/support/index.tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronRight, Headphones, MessageSquarePlus, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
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
  SUPPORT_CATEGORIES,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_LIMITS,
  SUPPORT_STATUS_LABELS,
  validateNewTicketInput,
  type SupportActionError,
  type SupportCategory,
  type SupportFormError,
  type SupportStatus,
} from '@/domain/support/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  createSupportTicket,
  fetchMySupportTickets,
  fetchSupportContextOptions,
  SupportActionFailure,
} from '@/services/support/supportService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const FORM_ERRORS: Record<SupportFormError, { ar: string; en: string }> = {
  bad_category: { ar: 'اختر تصنيف المشكلة.', en: 'Select a valid category.' },
  bad_subject: { ar: 'عنوان التذكرة لازم يكون بين 5 و 120 حرف.', en: 'Subject must be 5–120 characters.' },
  bad_body: { ar: 'اكتب تفاصيل مشكلتك (حتى 2000 حرف).', en: 'Enter ticket details (up to 2000 chars).' },
};

const ACTION_ERRORS: Record<SupportActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت للتواصل مع الدعم.', en: 'Internet connection is required.' },
  signed_out: { ar: 'سجل الدخول أولاً لفتح تذكرة دعم.', en: 'Sign in first to open a ticket.' },
  open_limit_reached: { ar: 'لديك 5 تذاكر مفتوحة بالفعل. أغلق تذكرة قديمة أولاً.', en: 'Open ticket limit reached (5).' },
  ticket_closed: { ar: 'هذه التذكرة مغلقة.', en: 'This ticket is closed.' },
  payment_not_found: { ar: 'طلب الدفع المرتبط غير موجود.', en: 'Linked payment order not found.' },
  not_found: { ar: 'التذكرة غير موجودة.', en: 'Ticket not found.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مجدداً.', en: 'Something went wrong. Try again.' },
};

function statusColor(status: SupportStatus): { fg: string; bg: string } {
  switch (status) {
    case 'open':
      return { fg: colors.danger, bg: colors.dangerMuted };
    case 'in_progress':
      return { fg: colors.primaryHover, bg: colors.primaryMuted };
    case 'awaiting_user':
      return { fg: colors.goldHighlight, bg: colors.goldMuted };
    case 'resolved':
      return { fg: colors.success, bg: colors.successMuted };
    default:
      return { fg: colors.textSecondary, bg: colors.chip };
  }
}

export default function SupportTicketsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState<SupportCategory>('verification');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [paymentOrderId, setPaymentOrderId] = useState<string | null>(null);
  const [tournamentId, setTournamentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ticketsQuery = useQuery({
    queryKey: ['support', 'tickets', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchMySupportTickets(userId),
  });

  const optionsQuery = useQuery({
    queryKey: ['support', 'context-options', userId, isAr],
    enabled: Boolean(userId) && modalOpen,
    queryFn: () => fetchSupportContextOptions(userId, isAr),
  });

  const tickets = ticketsQuery.data ?? [];
  const options = optionsQuery.data;

  const handleCreate = async () => {
    if (!userId) return;
    const checked = validateNewTicketInput({
      category,
      subject,
      body,
      relatedPaymentOrderId: paymentOrderId,
      relatedTournamentId: tournamentId,
    });
    if (!checked.ok) {
      Alert.alert(tx({ ar: 'راجع البيانات', en: 'Check details' }), tx(FORM_ERRORS[checked.error]));
      return;
    }

    setBusy(true);
    try {
      const id = await createSupportTicket(userId, checked.value);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModalOpen(false);
      setSubject('');
      setBody('');
      setPaymentOrderId(null);
      setTournamentId(null);
      await qc.invalidateQueries({ queryKey: ['support', 'tickets'] });
      router.push(\`/support/\${id}\` as Href);
    } catch (e) {
      const code: SupportActionError = e instanceof SupportActionFailure ? e.code : 'unknown';
      Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ACTION_ERRORS[code]));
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
              refreshing={ticketsQuery.isRefetching}
              onRefresh={() => void ticketsQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'مركز الدعم الفني' : 'Support Center'}
            subtitle={isAr ? 'تواصل مباشر مع إدارة MOBA PRO لحل مشاكل الحساب والبطولات والدفع' : 'Direct help desk for account, verification, payment & tournament issues'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.iconBadge}>
                <Headphones size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'تذاكر الدعم المباشر' : 'Direct Support Tickets'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'افتح تذكرة وسيرد عليك فريقنا داخل التطبيق مع إمكانية ربطها بطلب الدفع أو البطولة.'
                    : 'Open a ticket and track staff replies right inside the app.'}
                </Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول للتواصل مع الدعم' : 'Sign in to contact support'}
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : (
              <GradientButton
                label={isAr ? '+ فتح تذكرة دعم جديدة' : '+ Open New Support Ticket'}
                variant="gold"
                onPress={() => setModalOpen(true)}
              />
            )}
          </GradientCard>

          {userId ? (
            ticketsQuery.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : tickets.length === 0 ? (
              <GradientCard contentStyle={styles.centerBox}>
                <MessageSquarePlus size={30} color={colors.textSecondary} />
                <Text style={styles.emptyTitle}>{isAr ? 'لا توجد تذاكر دعم حالياً' : 'No support tickets yet'}</Text>
                <Text style={styles.muted}>
                  {isAr ? 'لو واجهت أي مشكلة في التوثيق أو الدفع أو البطولات، افتح تذكرة وسنساعدك فوراً.' : 'Need help with verification, payments or matches? Open a ticket anytime.'}
                </Text>
              </GradientCard>
            ) : (
              tickets.map((ticket, idx) => {
                const badge = statusColor(ticket.status);
                return (
                  <Animated.View key={ticket.id} entering={FadeInDown.delay(idx * 40).duration(240)}>
                    <Pressable
                      onPress={() => router.push(\`/support/\${ticket.id}\` as Href)}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <GradientCard contentStyle={styles.ticketCard}>
                        <View style={styles.ticketHead}>
                          <View style={styles.catPill}>
                            <Text style={styles.catText}>{tx(SUPPORT_CATEGORY_LABELS[ticket.category])}</Text>
                          </View>
                          <View style={[styles.statusPill, { backgroundColor: badge.bg, borderColor: badge.fg }]}>
                            <Text style={[styles.statusText, { color: badge.fg }]}>
                              {tx(SUPPORT_STATUS_LABELS[ticket.status])}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.titleRow}>
                          <Text style={styles.ticketTitle} numberOfLines={2}>{ticket.subject}</Text>
                          <ChevronRight size={18} color={colors.textSecondary} />
                        </View>
                        <Text style={styles.dateText}>
                          {new Date(ticket.updatedAt).toLocaleString(isAr ? 'ar-EG' : 'en-GB')}
                        </Text>
                      </GradientCard>
                    </Pressable>
                  </Animated.View>
                );
              })
            )
          ) : null}
        </ScrollView>

        {/* New Ticket Modal */}
        <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <View style={styles.modalSheet}>
                <View style={styles.modalHead}>
                  <Text style={styles.modalTitle}>{isAr ? 'فتح تذكرة دعم جديدة' : 'New Support Ticket'}</Text>
                  <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                    <X size={20} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.group}>
                  <Text style={styles.label}>{isAr ? 'القسم:' : 'Category:'}</Text>
                  <View style={styles.chipsWrap}>
                    {SUPPORT_CATEGORIES.map((c) => {
                      const active = category === c;
                      return (
                        <Pressable
                          key={c}
                          onPress={() => setCategory(c)}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {tx(SUPPORT_CATEGORY_LABELS[c])}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {category === 'payment' && options && options.paymentOrders.length > 0 ? (
                  <View style={styles.group}>
                    <Text style={styles.label}>{isAr ? 'ربط بطلب دفع (اختياري):' : 'Link payment order (optional):'}</Text>
                    <View style={styles.chipsWrap}>
                      {options.paymentOrders.map((o) => {
                        const active = paymentOrderId === o.id;
                        return (
                          <Pressable
                            key={o.id}
                            onPress={() => setPaymentOrderId(active ? null : o.id)}
                            style={[styles.chip, active && styles.chipActive]}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {category === 'tournament' && options && options.tournaments.length > 0 ? (
                  <View style={styles.group}>
                    <Text style={styles.label}>{isAr ? 'ربط ببطولة (اختياري):' : 'Link tournament (optional):'}</Text>
                    <View style={styles.chipsWrap}>
                      {options.tournaments.map((t) => {
                        const active = tournamentId === t.id;
                        return (
                          <Pressable
                            key={t.id}
                            onPress={() => setTournamentId(active ? null : t.id)}
                            style={[styles.chip, active && styles.chipActive]}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                <View style={styles.group}>
                  <Text style={styles.label}>{isAr ? 'عنوان المشكلة:' : 'Subject:'}</Text>
                  <TextInput
                    value={subject}
                    onChangeText={setSubject}
                    maxLength={SUPPORT_LIMITS.subjectMax}
                    placeholder={isAr ? 'مثال: تأخر مراجعة إيصال InstaPay' : 'e.g. Verification screenshot question'}
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>

                <View style={styles.group}>
                  <Text style={styles.label}>{isAr ? 'تفاصيل المشكلة:' : 'Details:'}</Text>
                  <TextInput
                    value={body}
                    onChangeText={setBody}
                    multiline
                    maxLength={SUPPORT_LIMITS.bodyMax}
                    placeholder={isAr ? 'اشرح مشكلتك بالتفصيل لنتمكن من مساعدتك بأسرع وقت...' : 'Describe your issue clearly...'}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.textArea]}
                  />
                </View>

                <GradientButton
                  label={busy ? (isAr ? 'جاري الإرسال...' : 'Submitting...') : isAr ? 'إرسال التذكرة' : 'Submit Ticket'}
                  variant="gold"
                  disabled={busy}
                  onPress={() => void handleCreate()}
                />
              </View>
            </ScrollView>
          </View>
        </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBadge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  ticketCard: { padding: spacing.lg, gap: spacing.xs },
  ticketHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  catPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catText: { color: colors.textSecondary, fontSize: 11, fontWeight: fontWeight.bold },
  statusPill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1 },
  statusText: { fontSize: 11, fontWeight: fontWeight.black },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: 2 },
  ticketTitle: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  dateText: { color: colors.textMuted, fontSize: 11, textAlign: 'left' },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modalScroll: { flexGrow: 1, justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.glowBorder,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  group: { gap: 6 },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primaryMuted, borderColor: colors.goldHighlight },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.goldHighlight },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
  },
  textArea: { minHeight: 96, textAlignVertical: 'top' },
});
`,
);

writeOut(
  mobile,
  'src/app/support/[id].tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Lock, Send, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_LIMITS,
  SUPPORT_STATUS_LABELS,
  validateTicketReply,
  type SupportActionError,
} from '@/domain/support/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  closeMySupportTicket,
  fetchSupportTicketThread,
  sendSupportReply,
  SupportActionFailure,
} from '@/services/support/supportService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const ERRORS: Record<SupportActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت.', en: 'Internet connection required.' },
  signed_out: { ar: 'سجل الدخول أولاً.', en: 'Please sign in first.' },
  open_limit_reached: { ar: 'وصلت للحد الأقصى للتذاكر المفتوحة.', en: 'Open ticket limit reached.' },
  ticket_closed: { ar: 'التذكرة مغلقة ولا يمكن الرد عليها.', en: 'Ticket is closed.' },
  payment_not_found: { ar: 'طلب الدفع غير موجود.', en: 'Payment order not found.' },
  not_found: { ar: 'التذكرة غير موجودة.', en: 'Ticket not found.' },
  unknown: { ar: 'حدث خطأ غير متوقع.', en: 'Unexpected error.' },
};

export default function SupportTicketThreadScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const ticketId = typeof id === 'string' ? id : '';
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['support', 'thread', ticketId],
    enabled: Boolean(ticketId),
    queryFn: () => fetchSupportTicketThread(ticketId),
  });

  const thread = query.data;
  const ticket = thread?.ticket;
  const isClosed = ticket?.status === 'closed';

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['support', 'thread', ticketId] }),
      qc.invalidateQueries({ queryKey: ['support', 'tickets'] }),
    ]);
  };

  const showError = (e: unknown) => {
    const code: SupportActionError = e instanceof SupportActionFailure ? e.code : 'unknown';
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
  };

  const handleSend = async () => {
    if (!userId || !ticket) return;
    const checked = validateTicketReply(reply);
    if (!checked.ok) {
      Alert.alert(tx({ ar: 'اكتب رسالتك', en: 'Message required' }), tx({ ar: 'الرد لا يمكن أن يكون فارغاً.', en: 'Reply cannot be empty.' }));
      return;
    }
    setBusy(true);
    try {
      await sendSupportReply(userId, ticket.id, checked.body);
      if (Platform.OS !== 'web') void Haptics.selectionAsync();
      setReply('');
      await refresh();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    if (!ticket) return;
    Alert.alert(
      tx({ ar: 'إغلاق التذكرة', en: 'Close ticket' }),
      tx({ ar: 'هل تم حل مشكلتك وتريد إغلاق هذه التذكرة نهائياً؟', en: 'Mark this ticket as closed?' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'إغلاق التذكرة', en: 'Close Ticket' }),
          onPress: () => {
            setBusy(true);
            void closeMySupportTicket(ticket.id)
              .then(refresh)
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.root}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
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
              title={ticket ? ticket.subject : isAr ? 'محادثة الدعم' : 'Support Ticket'}
              subtitle={
                ticket
                  ? \`\${tx(SUPPORT_CATEGORY_LABELS[ticket.category])} • \${tx(SUPPORT_STATUS_LABELS[ticket.status])}\`
                  : undefined
              }
              accessory={
                ticket && !isClosed ? (
                  <Pressable onPress={handleClose} disabled={busy} style={styles.closeBtn}>
                    <CheckCircle2 size={14} color={colors.success} />
                    <Text style={styles.closeBtnText}>{isAr ? 'إغلاق' : 'Close'}</Text>
                  </Pressable>
                ) : undefined
              }
            />

            {query.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : !thread || !ticket ? (
              <GradientCard contentStyle={styles.centerBox}>
                <Text style={styles.muted}>{isAr ? 'التذكرة غير موجودة.' : 'Ticket not found.'}</Text>
              </GradientCard>
            ) : (
              <View style={styles.threadWrap}>
                {thread.messages.map((m) => (
                  <View
                    key={m.id}
                    style={[styles.bubble, m.isStaff ? styles.staffBubble : styles.userBubble]}
                  >
                    <View style={styles.bubbleHead}>
                      <View style={styles.authorRow}>
                        {m.isStaff ? <ShieldCheck size={14} color={colors.goldHighlight} /> : null}
                        <Text style={[styles.authorName, m.isStaff && styles.staffName]}>
                          {m.isStaff
                            ? isAr ? 'فريق دعم MOBA PRO' : 'MOBA PRO Support'
                            : isAr ? 'أنت' : 'You'}
                        </Text>
                      </View>
                      <Text style={styles.msgTime}>
                        {new Date(m.createdAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    <Text style={styles.msgBody}>{m.body}</Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {ticket ? (
            isClosed ? (
              <View style={styles.closedBar}>
                <Lock size={15} color={colors.textSecondary} />
                <Text style={styles.muted}>{isAr ? 'هذه التذكرة مغلقة.' : 'This ticket is closed.'}</Text>
              </View>
            ) : (
              <View style={styles.composer}>
                <TextInput
                  value={reply}
                  onChangeText={setReply}
                  maxLength={SUPPORT_LIMITS.bodyMax}
                  multiline
                  placeholder={isAr ? 'اكتب ردك هنا...' : 'Write your reply...'}
                  placeholderTextColor={colors.textMuted}
                  style={styles.replyInput}
                />
                <Pressable
                  onPress={() => void handleSend()}
                  disabled={busy || !reply.trim()}
                  style={[styles.sendBtn, (!reply.trim() || busy) && styles.sendDisabled]}
                >
                  <Send size={18} color={colors.background} />
                </Pressable>
              </View>
            )
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.successMuted,
    borderWidth: 1,
    borderColor: colors.success,
  },
  closeBtnText: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  threadWrap: { gap: spacing.sm },
  bubble: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 6,
  },
  userBubble: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.glowBorder,
  },
  staffBubble: {
    backgroundColor: colors.surface,
    borderColor: 'rgba(245,158,11,0.55)',
  },
  bubbleHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  authorName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  staffName: { color: colors.goldHighlight },
  msgTime: { color: colors.textMuted, fontSize: 10 },
  msgBody: { color: colors.text, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  closedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  replyInput: {
    flex: 1,
    maxHeight: 110,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.sm,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.goldHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.45 },
});
`,
);

// Wire /support into Mobile _layout.tsx & compete.tsx
const mobLayoutPath = join(mobile, 'src/app/_layout.tsx');
if (existsSync(mobLayoutPath)) {
  const txt = readFileSync(mobLayoutPath, 'utf8');
  if (!txt.includes('name="support/index"')) {
    writeFileSync(
      mobLayoutPath,
      txt.replace(
        `<Stack.Screen name="missions/index" options={{ animation: 'slide_from_right' }} />`,
        `<Stack.Screen name="missions/index" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="support/index" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="support/[id]" options={{ animation: 'slide_from_right' }} />`,
      ),
      'utf8',
    );
    console.log('[ok] apps/mobile/src/app/_layout.tsx updated');
  }
}

const competePath = join(mobile, 'src/app/(tabs)/compete.tsx');
if (existsSync(competePath)) {
  const txt = readFileSync(competePath, 'utf8');
  if (!txt.includes("'/support'")) {
    const updated = txt.replace(
      /(onPress=\{\(\) => router\.push\('\/missions' as Href\)\}\s*\/>)/,
      `$1
            <GradientButton
              label={isAr ? 'مركز الدعم الفني والتذاكر' : 'Support Center & Tickets'}
              variant="primary"
              onPress={() => router.push('/support' as Href)}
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

console.log('\nTASK 4 COMPLETE! Admin + Mobile Support Tickets Desk are green.');