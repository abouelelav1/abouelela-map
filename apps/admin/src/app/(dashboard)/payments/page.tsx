import Link from 'next/link';

import { parseStatusFilter, PAYMENT_STATUSES, summarizeOrders, type PaymentStatusFilter } from '@/features/payments/domain/payments';
import { listPaymentOrders } from '@/features/payments/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const STATUS_LABEL: Record<PaymentStatusFilter, { ar: string; en: string }> = {
  all: { ar: 'الكل', en: 'All' },
  completed: { ar: 'مكتمل', en: 'Completed' },
  pending: { ar: 'قيد التأكيد', en: 'Pending' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
  refunded: { ar: 'مسترد', en: 'Refunded' },
};

const STATUS_TONE: Record<string, string> = {
  completed: 'bg-emerald-500/15 text-emerald-300',
  pending: 'bg-amber-500/15 text-amber-300',
  rejected: 'bg-red-500/15 text-red-300',
  refunded: 'bg-slate-500/20 text-slate-300',
};

/** Read-only monitor of Google Play purchases (no manual approval: Google is the source of truth). */
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const sp = await searchParams;
  const filter = parseStatusFilter(sp.status);

  const db = await createSupabaseServerClient();
  const result = db ? await listPaymentOrders(db, filter) : ({ ok: false } as const);
  const orders = result.ok ? result.orders : [];
  const summary = summarizeOrders(orders);
  const dateFmt = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-wide text-ink">
          {isAr ? 'مشتريات Google Play' : 'Google Play purchases'}
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          {isAr
            ? 'كل المشتريات الرقمية بتتم عن طريق Google Play Billing بس. الطلب بيتسجل ويتفعّل تلقائي بعد ما السيرفر يتأكد من Google، فالصفحة دي للمتابعة بس ومفيهاش موافقة يدوية. الاسترداد بيتعمل من Google Play Console.'
            : 'All digital purchases go through Google Play Billing only. An order is recorded and fulfilled automatically after the server confirms it with Google, so this page is read-only. Refunds are issued from the Google Play Console.'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: isAr ? 'طلبات في القائمة' : 'Orders listed', value: summary.orders.toLocaleString('en-US') },
          { label: isAr ? 'مكتملة' : 'Completed', value: summary.completed.toLocaleString('en-US') },
          { label: isAr ? 'إيراد المكتمل (جنيه)' : 'Completed revenue (EGP)', value: summary.revenueEgp.toLocaleString('en-US') },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">{kpi.label}</p>
            <p className="mt-1 font-display text-2xl font-bold text-ink">{kpi.value}</p>
          </div>
        ))}
      </div>

      <nav className="flex flex-wrap gap-2" aria-label={isAr ? 'فلترة الحالة' : 'Status filter'}>
        {(['all', ...PAYMENT_STATUSES] as const).map((s) => (
          <Link
            key={s}
            href={s === 'all' ? '/payments' : `/payments?status=${s}`}
            aria-current={filter === s ? 'page' : undefined}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              filter === s ? 'border-primary/60 bg-primary/20 text-ink' : 'border-line bg-surface text-muted hover:text-ink'
            }`}
          >
            {isAr ? STATUS_LABEL[s].ar : STATUS_LABEL[s].en}
          </Link>
        ))}
      </nav>

      {!result.ok ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-sm font-semibold text-red-300">
          {isAr ? 'تعذر تحميل الطلبات. جرّب تاني بعد شوية.' : 'Could not load orders. Try again shortly.'}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
          {isAr ? 'مفيش مشتريات في الحالة دي لسه.' : 'No purchases in this status yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="px-4 py-3 text-start">{isAr ? 'المنتج' : 'Product'}</th>
                <th className="px-4 py-3 text-start">{isAr ? 'المبلغ' : 'Amount'}</th>
                <th className="px-4 py-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-3 text-start">{isAr ? 'رقم طلب Google' : 'Google order id'}</th>
                <th className="px-4 py-3 text-start">{isAr ? 'اللاعب' : 'Player'}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line/60 last:border-0">
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{dateFmt.format(new Date(order.createdAt))}</td>
                  <td className="px-4 py-3 text-ink">
                    <span className="font-mono text-xs">{order.productRefId}</span>
                    <span className="ms-2 text-xs text-muted">{order.productType}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-display font-bold text-amber-300">
                    {order.amountEgp.toLocaleString('en-US')} {order.currency}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${STATUS_TONE[order.status] ?? 'bg-surface-deep text-muted'}`}>
                      {order.status in STATUS_LABEL
                        ? isAr
                          ? STATUS_LABEL[order.status as PaymentStatusFilter].ar
                          : STATUS_LABEL[order.status as PaymentStatusFilter].en
                        : order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{order.googleOrderId ?? '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted" dir="ltr">
                    {order.userId.slice(0, 8)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
