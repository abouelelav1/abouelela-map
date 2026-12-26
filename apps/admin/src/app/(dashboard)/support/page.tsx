import Link from 'next/link';
import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import { replySupportTicketAction, updateSupportTicketAction } from '@/features/support/actions';
import {
  CATEGORY_LABELS,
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

  const ideasOnly = sp.kind === 'ideas';
  const loaded = await loadSupportDashboard(db, statusFilter, ideasOnly);
  if (!loaded.ok) {
    return (
      <div className="card p-6 text-sm text-danger">
        {isAr ? `تعذر تحميل تذاكر الدعم: ${loaded.error}` : `Failed to load support tickets: ${loaded.error}`}
      </div>
    );
  }

  const dashboard: SupportDashboardData = loaded.data;
  const { tickets, messagesByTicket, authorNames, counts, pictures } = dashboard;

  return (
    <div className="space-y-8">
      <div className="page-head">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            {isAr ? 'مركز الدعم الفني وتذاكر اللاعبين' : 'Player Support & Tickets Desk'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {isAr
              ? 'الرد المباشر على تذاكر اللاعبين المرتبطة بالتوثيق والمدفوعات والبطولات.'
              : 'Respond to player tickets linked to verification, payments, and tournaments.'}
          </p>
        </div>
      </div>

      {notice ? (
        <div className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">
          {isAr ? `تم حفظ التحديث بنجاح (${notice})` : `Saved successfully (${notice})`}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {isAr ? `تعذر تنفيذ العملية: ${error}` : `Action failed: ${error}`}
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
        <Link
          href="/support?kind=ideas"
          className={ideasOnly ? 'rounded-full border border-gold bg-primary/20 px-4 py-1.5 text-xs font-bold text-gold-hi' : 'rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-semibold text-muted hover:text-ink'}
        >
          {isAr ? 'أفكار اللاعيبة' : 'Player ideas'}
        </Link>
        {FILTER_TABS.map((tab) => {
          const active = !ideasOnly && statusFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={tab.key === 'all' ? '/support' : `/support?status=${tab.key}`}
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
                      {playerName} • <span>{CATEGORY_LABELS[ticket.category]?.[isAr ? 0 : 1] ?? ticket.category}</span> •{' '}
                      <span className="ltr-term">{new Date(ticket.created_at).toLocaleString()}</span>
                    </p>
                    {ticket.related_payment_order_id || ticket.related_tournament_id ? (
                      <p className="ltr-term mt-1 text-[11px] text-gold-hi">
                        {ticket.related_payment_order_id ? `Payment: ${ticket.related_payment_order_id} ` : ''}
                        {ticket.related_tournament_id ? `Tournament: ${ticket.related_tournament_id}` : ''}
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
                        {msg.attachment_path && pictures.has(msg.attachment_path) ? (
                          <a href={pictures.get(msg.attachment_path)} target="_blank" rel="noreferrer">
                            <img src={pictures.get(msg.attachment_path)} alt={isAr ? 'الصورة المرفقة' : 'Attached picture'} className="mt-2 max-h-72 rounded-xl border border-line" />
                          </a>
                        ) : null}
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
