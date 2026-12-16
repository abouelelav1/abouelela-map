import Link from 'next/link';

import { approvePaymentAction, rejectPaymentAction } from '@/features/payments/actions';
import { parseStatusFilter, PAYMENT_STATUSES } from '@/features/payments/domain/payments';
import { listPaymentOrders } from '@/features/payments/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; notice?: string; error?: string }>;
}) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const filter = parseStatusFilter(sp.status ?? 'awaiting_receipt');

  const db = await createSupabaseServerClient();
  const orders = db ? await listPaymentOrders(db, filter) : [];
  const backQuery = `status=${filter}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-ink">
            {isAr ? 'مراجعة المدفوعات (فلوس حقيقية بدون كوينز)' : 'Payment Orders Review (Real-Money Only)'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {isAr
              ? 'مراجعة تحويلات InstaPay / Vodafone Cash / Fawry وإيصالات Google Play Billing.'
              : 'Review InstaPay, Vodafone Cash, Fawry receipts and Google Play Billing orders.'}
          </p>
        </div>
      </div>

      {sp.notice ? (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300">
          {sp.notice === 'approved'
            ? isAr
              ? 'تم تأكيد الطلب وتفعيله بنجاح.'
              : 'Payment order approved and fulfilled.'
            : isAr
              ? 'تم رفض الطلب وتسجيل السبب.'
              : 'Payment order rejected.'}
        </div>
      ) : null}

      {sp.error ? (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300">
          {isAr ? `تعذر تنفيذ العملية (${sp.error}). تأكد من رقم المرجع أو سبب الرفض.` : `Action failed (${sp.error}). Check reference or reason.`}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(['awaiting_receipt', 'pending', 'completed', 'rejected', 'all'] as const).map((s) => (
          <Link
            key={s}
            href={`/payments?status=${s}`}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              filter === s
                ? 'border-primary/60 bg-primary/20 text-ink'
                : 'border-line bg-surface text-muted hover:text-ink'
            }`}
          >
            {s}
          </Link>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
          {isAr ? 'لا توجد طلبات دفع في هذه الحالة حالياً.' : 'No payment orders in this status.'}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isOpen = order.status === 'awaiting_receipt' || order.status === 'pending';
            return (
              <div key={order.id} className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-primary/20 px-2.5 py-0.5 text-xs font-bold text-violet-200">
                        {order.channel}
                      </span>
                      <span className="rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                        {order.amountEgp} {order.currency}
                      </span>
                      <span className="text-xs text-muted">
                        {order.productType} · {order.productRefId}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      Order: <span className="font-mono text-ink">{order.id}</span>
                    </p>
                    {order.externalTransactionId ? (
                      <p className="text-xs text-emerald-300">
                        Ref: <span className="font-mono">{order.externalTransactionId}</span>
                      </p>
                    ) : null}
                  </div>

                  {order.receiptSignedUrl ? (
                    <a
                      href={order.receiptSignedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
                    >
                      {isAr ? 'عرض إيصال التحويل' : 'View Transfer Receipt'}
                    </a>
                  ) : null}
                </div>

                {isOpen ? (
                  <div className="mt-4 grid gap-3 border-t border-line pt-4 lg:grid-cols-2">
                    <form action={approvePaymentAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={order.id} />
                      <input type="hidden" name="back" value={backQuery} />
                      <input
                        name="externalRef"
                        required
                        minLength={4}
                        placeholder={isAr ? 'رقم مرجع التحويل (InstaPay / Fawry)' : 'Transfer Reference ID'}
                        className="min-w-0 flex-1 rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        {isAr ? 'تأكيد وتفعيل' : 'Approve & Fulfill'}
                      </button>
                    </form>

                    <form action={rejectPaymentAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={order.id} />
                      <input type="hidden" name="back" value={backQuery} />
                      <input
                        name="reason"
                        required
                        minLength={5}
                        placeholder={isAr ? 'سبب الرفض (5 أحرف على الأقل)' : 'Rejection reason (min 5 chars)'}
                        className="min-w-0 flex-1 rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink"
                      />
                      <button
                        type="submit"
                        className="rounded-xl border border-red-500/50 bg-red-500/15 px-4 py-2 text-xs font-bold text-red-300 hover:bg-red-500/25"
                      >
                        {isAr ? 'رفض' : 'Reject'}
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
