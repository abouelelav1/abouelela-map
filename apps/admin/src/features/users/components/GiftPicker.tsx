'use client';

import { Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { cx } from '@/components/ui';
import { ItemPicture } from '@/features/shop/components/ItemPicture';
import { RARITIES, TYPES } from '@/features/shop/labels';

import { grantCosmeticsAction } from '../actions';
import { GIFTS_MAX } from '../domain/users';
import type { GiftItem } from '../repository';

const plain = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

function Send({ count, isAr }: { count: number; isAr: boolean }) {
  const { pending } = useFormStatus();
  const label = pending ? (isAr ? 'بيتبعت…' : 'Sending…') : count === 0 ? (isAr ? 'اختار الهدايا' : 'Choose gifts') : isAr ? `ابعت الهدايا (${count})` : `Send gifts (${count})`;
  return (
    <button type="submit" disabled={pending || count === 0} className="btn-esports disabled:opacity-50">
      {label}
    </button>
  );
}

/** Every item the player does not have, by picture. Tick as many as you like; they are sent together. */
export function GiftPicker({ userId, items, isAr }: { userId: string; items: GiftItem[]; isAr: boolean }) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const at = isAr ? 0 : 1;
  const types = useMemo(() => [...new Set(items.map((i) => i.type))], [items]);
  const shown = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return items.filter((i) => (type === 'all' || i.type === type) && words.every((w) => plain(`${i.name_ar} ${i.name_en}`).includes(w)));
  }, [items, query, type]);
  const allOn = shown.length > 0 && shown.every((i) => picked.has(i.id));

  const toggle = (ids: string[], on: boolean) =>
    setPicked((now) => {
      const next = new Set(now);
      for (const id of ids) {
        if (!on) next.delete(id);
        else if (next.size < GIFTS_MAX) next.add(id);
      }
      return next;
    });

  return (
    <form action={grantCosmeticsAction} className="mt-4 space-y-3">
      <input type="hidden" name="user_id" value={userId} />
      {/* The choice stays when the list is filtered. */}
      {[...picked].map((id) => (
        <input key={id} type="hidden" name="cosmetic_ids" value={id} />
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-44 flex-1">
          <Search aria-hidden className="absolute start-3 top-3 size-4 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
            aria-label={isAr ? 'دوّر على هدية' : 'Search gifts'}
            placeholder={isAr ? 'دوّر بالاسم' : 'Search by name'}
            className="h-10 w-full rounded-xl border border-line bg-surface-deep ps-9 pe-3 text-sm text-ink"
          />
        </label>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label={isAr ? 'النوع' : 'Type'} className="h-10 rounded-xl border border-line bg-surface-deep px-3 text-sm text-ink">
          <option value="all">{isAr ? 'كل الأنواع' : 'All types'}</option>
          {types.map((v) => (
            <option key={v} value={v}>
              {TYPES[v]?.[at] ?? v}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => toggle(shown.map((i) => i.id), !allOn)} disabled={shown.length === 0} className="btn-quiet">
          {allOn ? (isAr ? 'شيل المعروض' : 'Clear shown') : isAr ? 'اختار المعروض' : 'Pick shown'}
        </button>
      </div>

      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{isAr ? 'مفيش هدايا بالاسم ده.' : 'No gifts match.'}</p>
      ) : (
        <ul className="grid max-h-[26rem] grid-cols-2 gap-2 overflow-y-auto p-1 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
          {shown.map((i) => {
            const on = picked.has(i.id);
            return (
              <li key={i.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle([i.id], !on)}
                  className={cx('relative w-full overflow-hidden rounded-xl border bg-surface-deep text-start', on ? 'border-gold-hi ring-1 ring-gold-hi' : 'border-line hover:border-primary/60')}
                >
                  <span className="block h-24 bg-elevated">
                    <ItemPicture item={i} />
                  </span>
                  {on ? (
                    <span className="absolute end-2 top-2 flex size-6 items-center justify-center rounded-full bg-gold-hi text-black">
                      <Check aria-hidden className="size-4" />
                    </span>
                  ) : null}
                  <span className="block p-2">
                    <span className="block truncate text-xs font-bold text-ink">{isAr ? i.name_ar : i.name_en}</span>
                    <span className="block truncate text-xs text-muted">
                      {TYPES[i.type]?.[at] ?? i.type} · {RARITIES[i.rarity]?.[at] ?? i.rarity}
                      {i.is_active ? '' : isAr ? ' · مخفي' : ' · hidden'}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <label htmlFor="gift-reason" className="mb-1 block text-xs font-semibold text-muted">
          {isAr ? 'السبب (بيتسجل)' : 'Reason (logged)'}
        </label>
        <input id="gift-reason" name="reason" required minLength={3} maxLength={200} className="w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Send count={picked.size} isAr={isAr} />
        {picked.size > 0 ? (
          <button type="button" onClick={() => setPicked(new Set())} className="text-xs font-bold text-violet-300">
            {isAr ? 'امسح الاختيار' : 'Clear choice'}
          </button>
        ) : null}
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" name="notify" defaultChecked />
          {isAr ? 'ابعت إشعار واحد بكل الهدايا' : 'One notification for all gifts'}
        </label>
      </div>
    </form>
  );
}
