'use client';

import { COSMETIC_RARITIES, COSMETIC_TYPES } from '@abouelela/shared';
import { Archive, Coins, Funnel, LayoutGrid, List, Play, Plus, Search, ShoppingCart, SquarePen } from 'lucide-react';
import { memo, useCallback, useDeferredValue, useMemo, useOptimistic, useState, useTransition } from 'react';

import { StatKpiCard } from '@/components/EsportsUi';
import { Pager } from '@/components/Pager';
import { cx } from '@/components/ui';
import { paginate } from '@/lib/paging';

import { toggleShopItemAction, type ShopActionState } from '../actions';
import { activeFilters, listShop, NO_FILTERS, PAGE_SIZES, pictureOf, shopStats, SORTS, TABS, type ShopFilters, type Sort, type Tab } from '../domain/list';
import { PRICE_KINDS } from '../domain/shop';
import { ERRORS, PRICES, RARITIES, TYPES, UNLOCKS, type Pair } from '../labels';
import type { ShopItemRow } from '../repository';
import { ShopEditor } from './ShopEditor';

const TAB_LABELS: Record<Tab, Pair> = { all: ['الكل', 'All'], skin: ['السكنات', 'Skins'], avatar_border: ['إطارات الصورة', 'Frames'], nameplate: ['شرائط الاسم', 'Nameplates'], badge: ['الشارات', 'Badges'] };
const SORT_LABELS: Record<Sort, Pair> = { newest: ['الأحدث', 'Newest'], price_down: ['السعر: الأغلى', 'Price: high to low'], price_up: ['السعر: الأرخص', 'Price: low to high'], name: ['الاسم', 'Name'] };
const NOTICES: Record<string, Pair> = {
  created: ['اتضاف المنتج وهو مخفي. راجع شكله وبعدين اضغط "إظهار".', 'Item added as hidden. Check it, then press "Show".'],
  updated: ['اتحفظ التعديل.', 'Changes saved.'],
  shown: ['المنتج ظاهر في المتجر.', 'The item is live in the shop.'],
  hidden: ['المنتج اتخفى. اللي اشتراه محتفظ بيه.', 'The item is hidden. Owners keep it.'],
};
const RARITY_TONE: Record<string, string> = {
  common: 'border-slate-400/50 bg-slate-900 text-slate-200',
  rare: 'border-sky-400/50 bg-sky-950 text-sky-300',
  epic: 'border-violet-400/50 bg-violet-950 text-violet-300',
  legendary: 'border-orange-400/50 bg-orange-950 text-orange-300',
  mythic: 'border-rose-400/50 bg-rose-950 text-rose-300',
  sssr: 'border-gold-hi/60 bg-amber-950 text-gold-hi',
};
const FIELD = 'h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ink';

const priceText = (i: ShopItemRow, isAr: boolean): string => {
  if (i.price_coins !== null) return `${i.price_coins.toLocaleString('en-US')} ${isAr ? 'كوينز' : 'Coins'}`;
  if (i.price_egp !== null) return `${Number(i.price_egp).toLocaleString('en-US')} ${isAr ? 'جنيه' : 'EGP'}`;
  if (i.unlock) return `${UNLOCKS[i.unlock.kind]?.[isAr ? 0 : 1] ?? ''} ${i.unlock.value}`;
  return isAr ? 'مكافأة بس' : 'Reward only';
};

/** The item's own picture; its colours when it has none or the picture does not load. */
function Picture({ item, small }: { item: ShopItemRow; small?: boolean }) {
  const src = pictureOf(item);
  const [failed, setFailed] = useState<string | null>(null);
  const p = item.preview_config_json;
  if (src && failed !== src) {
    const wide = item.type === 'profile_theme' || item.type === 'banner';
    return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)} className={cx('size-full', wide ? 'object-cover' : small ? 'object-contain' : 'object-contain p-2')} />;
  }
  const colours = p.stops?.length ? p.stops : ['#2A2444', '#141222'];
  return (
    <span aria-hidden className="flex size-full items-center justify-center">
      <span className={cx('flex items-center justify-center rounded-lg px-3 font-bold', small ? 'size-9 text-xs' : 'h-16 min-w-24 text-xl')} style={{ background: `linear-gradient(135deg, ${colours.join(', ')})`, color: p.textColor ?? '#fff' }}>
        {p.textColor || item.type === 'name_style' ? 'Aa' : ''}
      </span>
    </span>
  );
}

interface RowProps {
  item: ShopItemRow;
  isAr: boolean;
  onEdit: (item: ShopItemRow) => void;
  onToggle: (item: ShopItemRow) => void;
}

const Rarity = ({ value, isAr }: { value: string; isAr: boolean }) => <span className={cx('rounded-full border px-2.5 py-0.5 text-xs font-bold', RARITY_TONE[value])}>{RARITIES[value]?.[isAr ? 0 : 1] ?? value}</span>;

function Buttons({ item, isAr, onEdit, onToggle }: RowProps) {
  const name = isAr ? item.name_ar : item.name_en;
  return (
    <>
      <button type="button" onClick={() => onToggle(item)} aria-label={`${item.is_active ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'} ${name}`} className="btn-quiet">{item.is_active ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}</button>
      <button type="button" onClick={() => onEdit(item)} aria-label={`${isAr ? 'تعديل' : 'Edit'} ${name}`} className="btn-quiet border-primary/50 bg-primary/15 text-violet-200">
        {isAr ? 'تعديل' : 'Edit'}
        <SquarePen aria-hidden className="size-3.5" />
      </button>
    </>
  );
}

const ItemCard = memo(function ItemCard(props: RowProps) {
  const { item, isAr } = props;
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className={cx('relative h-40 bg-elevated', !item.is_active && 'opacity-50')}>
        <Picture item={item} />
        <span className="absolute start-2.5 top-2.5"><Rarity value={item.rarity} isAr={isAr} /></span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="truncate text-sm font-bold text-ink">{isAr ? item.name_ar : item.name_en}</h3>
        <p className="text-sm font-semibold text-gold-hi">
          {priceText(item, isAr)}
          {item.price_ads ? <span className="font-normal text-muted">{isAr ? ` أو ${item.price_ads} إعلان` : ` or ${item.price_ads} ads`}</span> : null}
        </p>
        <div className="mt-auto flex items-center gap-2 pt-2">
          <Buttons {...props} />
          {!item.is_active ? <span className="ms-auto text-xs text-muted">{isAr ? 'مخفي' : 'Hidden'}</span> : null}
        </div>
      </div>
    </article>
  );
});

function Table({ items, isAr, onEdit, onToggle }: Omit<RowProps, 'item'> & { items: ShopItemRow[] }) {
  const tr = (p: Pair) => p[isAr ? 0 : 1];
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="text-xs text-muted">
          <tr className="border-b border-line">
            {([['المنتج', 'Item'], ['النوع', 'Type'], ['الندرة', 'Rarity'], ['السعر', 'Price'], ['الحالة', 'Status'], ['', '']] as Pair[]).map((h, i) => <th key={i} scope="col" className="px-3 py-2.5 text-start font-semibold">{tr(h)}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((i) => (
            <tr key={i.id}>
              <td className="px-3 py-2">
                <div className="flex items-center gap-3">
                  <span className="size-10 shrink-0 overflow-hidden rounded-lg bg-elevated"><Picture item={i} small /></span>
                  <span className="min-w-0"><span className="block font-bold text-ink">{isAr ? i.name_ar : i.name_en}</span><span className="ltr-term block text-xs text-faint">{i.slug}</span></span>
                </div>
              </td>
              <td className="px-3 py-2 text-muted">{tr(TYPES[i.type] ?? [i.type, i.type])}</td>
              <td className="px-3 py-2"><Rarity value={i.rarity} isAr={isAr} /></td>
              <td className="px-3 py-2 font-semibold text-gold-hi">{priceText(i, isAr)}</td>
              <td className={cx('px-3 py-2', i.is_active ? 'text-success' : 'text-muted')}>{i.is_active ? tr(['ظاهر', 'Live']) : tr(['مخفي', 'Hidden'])}</td>
              <td className="px-3 py-2"><div className="flex justify-end gap-2"><Buttons item={i} isAr={isAr} onEdit={onEdit} onToggle={onToggle} /></div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ShopBoard({ items: saved, isAr }: { items: ShopItemRow[]; isAr: boolean }) {
  const tr = (p: Pair) => p[isAr ? 0 : 1];
  // A hidden or shown item changes at once; the server's answer then confirms or undoes it.
  const [items, flip] = useOptimistic(saved, (rows, change: { id: string; active: boolean }) => rows.map((r) => (r.id === change.id ? { ...r, is_active: change.active } : r)));
  const [, startToggle] = useTransition();
  const [filters, setFilters] = useState<ShopFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(PAGE_SIZES[0]);
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [more, setMore] = useState(false);
  const [editing, setEditing] = useState<ShopItemRow | 'new' | null>(null);
  const [answer, setAnswer] = useState<ShopActionState>(null);

  const set = (change: Partial<ShopFilters>) => {
    setFilters((f) => ({ ...f, ...change }));
    setPage(1);
  };
  const applied = useDeferredValue(filters);
  const found = useMemo(() => listShop(items, applied, isAr), [items, applied, isAr]);
  const shown = paginate(found, page, size);
  const stats = useMemo(() => shopStats(items), [items]);
  const extra = activeFilters(filters);

  const onEdit = useCallback((item: ShopItemRow) => setEditing(item), []);
  const onToggle = useCallback((item: ShopItemRow) => {
    startToggle(async () => {
      flip({ id: item.id, active: !item.is_active });
      setAnswer(await toggleShopItemAction(item.id, !item.is_active).catch((): ShopActionState => ({ ok: false, code: 'network', at: Date.now() })));
    });
  }, [flip]);

  const select = (label: Pair, value: string, onChange: (v: string) => void, options: readonly (readonly [string, Pair])[]) => (
    <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
      {tr(label)}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={FIELD}>
        <option value="all">{tr(['الكل', 'All'])}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{tr(l)}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{tr(['متجر الستايل', 'Style shop'])}</h1>
          <p className="mt-1 text-sm text-muted">{tr(['سكنات وإطارات وشارات، ولكل منتج سعر واحد. الشراء من Google Play لسه مش مفعّل.', 'Skins, frames and badges, each with one price. Buying from Google Play is not live yet.'])}</p>
        </div>
        <button type="button" onClick={() => setEditing('new')} className="btn-esports">
          <Plus aria-hidden className="size-4" />
          {tr(['منتج جديد', 'New item'])}
        </button>
      </div>

      <section aria-label={tr(['أرقام المتجر', 'Shop numbers'])} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatKpiCard title={tr(['كل المنتجات', 'All items'])} value={stats.total} accent="neutral" icon={<Archive className="size-5" />} />
        <StatKpiCard title={tr(['ظاهر في المتجر', 'Live in the shop'])} value={stats.live} hint={tr([`${stats.total - stats.live} مخفي`, `${stats.total - stats.live} hidden`])} accent="green" icon={<ShoppingCart className="size-5" />} />
        <StatKpiCard title={tr(['بالكوينز', 'For Coins'])} value={stats.coins} accent="gold" icon={<Coins className="size-5" />} />
        <StatKpiCard title="Google Play" value={stats.play} accent="purple" icon={<Play className="size-5" />} />
      </section>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-56 flex-1 lg:max-w-64">
            <span className="sr-only">{tr(['ابحث عن منتج', 'Search items'])}</span>
            <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-faint" />
            <input type="search" value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder={tr(['ابحث عن منتج...', 'Search items...'])} className={cx(FIELD, 'w-full ps-9')} />
          </label>
          <div role="group" aria-label={tr(['التصنيف', 'Category'])} className="flex flex-wrap items-center gap-1">
            {TABS.map((t) => (
              <button key={t} type="button" aria-pressed={filters.type === t} onClick={() => set({ type: t })} className={cx('h-9 rounded-full px-3.5 text-sm font-semibold transition-colors', filters.type === t ? 'bg-primary text-white' : 'text-muted hover:text-ink')}>
                {tr(TAB_LABELS[t])}
              </button>
            ))}
          </div>
          <div className="ms-auto flex items-center gap-2">
            <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className={cx('btn-quiet h-10 text-sm', extra > 0 && 'border-primary/60 text-violet-200')}>
              <Funnel aria-hidden className="size-4" />
              {tr(['تصفية', 'Filter'])}
              {extra > 0 ? ` (${extra})` : ''}
            </button>
            <select aria-label={tr(['الترتيب', 'Order'])} value={filters.sort} onChange={(e) => set({ sort: e.target.value as Sort })} className={FIELD}>
              {SORTS.map((v) => <option key={v} value={v}>{tr(SORT_LABELS[v])}</option>)}
            </select>
            <div role="group" aria-label={tr(['طريقة العرض', 'View'])} className="flex rounded-lg border border-line p-1">
              {([['grid', LayoutGrid, ['شبكة', 'Grid']], ['table', List, ['جدول', 'Table']]] as const).map(([v, Icon, label]) => (
                <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} aria-label={tr(label)} title={tr(label)} className={cx('flex size-8 items-center justify-center rounded-md transition-colors', view === v ? 'bg-primary text-white' : 'text-muted hover:text-ink')}>
                  <Icon aria-hidden className="size-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
        {more ? (
          <div className="card grid grid-cols-2 items-end gap-3 p-4 md:grid-cols-3 lg:grid-cols-6">
            {select(['النوع', 'Type'], filters.type, (v) => set({ type: v as ShopFilters['type'] }), COSMETIC_TYPES.map((v) => [v, TYPES[v] ?? [v, v]] as const))}
            {select(['الندرة', 'Rarity'], filters.rarity, (v) => set({ rarity: v as ShopFilters['rarity'] }), COSMETIC_RARITIES.map((v) => [v, RARITIES[v] ?? [v, v]] as const))}
            {select(['طريقة البيع', 'Sold for'], filters.price, (v) => set({ price: v as ShopFilters['price'] }), PRICE_KINDS.map((v) => [v, PRICES[v] ?? [v, v]] as const))}
            {select(['الحالة', 'Status'], filters.status, (v) => set({ status: v as ShopFilters['status'] }), [['live', ['ظاهر', 'Live']], ['hidden', ['مخفي', 'Hidden']]])}
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {tr(['في الصفحة', 'Per page'])}
              <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }} className={FIELD}>
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => set({ ...NO_FILTERS, sort: filters.sort })} className="btn-quiet h-10 text-sm">{tr(['امسح الفلاتر', 'Clear filters'])}</button>
          </div>
        ) : null}
      </div>

      {answer ? (
        <p key={answer.at} role={answer.ok ? 'status' : 'alert'} className={cx('rounded-lg border px-4 py-2.5 text-sm font-semibold', answer.ok ? 'border-success/40 bg-success/10 text-success' : 'border-danger/40 bg-danger/10 text-red-200')}>
          {tr((answer.ok ? NOTICES : ERRORS)[answer.code] ?? ['حصلت مشكلة ومتحفظش حاجة. جرّب تاني.', 'Something went wrong and nothing was saved. Try again.'])}
        </p>
      ) : null}

      {shown.total === 0 ? (
        <p className="card p-10 text-center text-sm text-muted">{items.length === 0 ? tr(['المتجر فاضي. ضيف أول منتج.', 'The shop is empty. Add the first item.']) : tr(['مفيش منتج بالمواصفات دي. غيّر البحث أو الفلاتر.', 'Nothing matches. Change the search or the filters.'])}</p>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.rows.map((item) => <ItemCard key={item.id} item={item} isAr={isAr} onEdit={onEdit} onToggle={onToggle} />)}
        </div>
      ) : (
        <Table items={shown.rows} isAr={isAr} onEdit={onEdit} onToggle={onToggle} />
      )}
      <Pager info={shown} isAr={isAr} noun={['منتج', 'items']} onPage={setPage} />

      {editing ? (
        <ShopEditor
          key={editing === 'new' ? 'new' : editing.id}
          isAr={isAr}
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(state) => {
            setAnswer(state);
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
