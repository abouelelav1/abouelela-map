'use client';

import { COSMETIC_RARITIES, COSMETIC_TYPES, UNLOCK_KINDS } from '@abouelela/shared';
import { X } from 'lucide-react';
import { startTransition, useActionState, useEffect, useRef } from 'react';

import { saveShopItemAction, type ShopActionState } from '../actions';
import { ORNAMENTS, PRICE_KINDS, priceKindOf } from '../domain/shop';
import { ERRORS, PRICES, RARITIES, TYPES, UNLOCKS, type Pair } from '../labels';
import type { ShopItemRow } from '../repository';

const INPUT = 'w-full rounded-lg border border-line bg-obsidian px-3 py-2 text-sm text-ink';
const LABEL = 'mb-1 block text-xs font-semibold text-muted';

function Fields({ isAr, item }: { isAr: boolean; item?: ShopItemRow }) {
  const tr = (pair: Pair) => pair[isAr ? 0 : 1];
  const p = item?.preview_config_json ?? {};
  return (
    <>
      <div>
        <label className={LABEL}>{tr(['الاسم (عربي)', 'Name (AR)'])}</label>
        <input name="name_ar" required maxLength={48} defaultValue={item?.name_ar} className={INPUT} />
      </div>
      <div>
        <label className={LABEL}>{tr(['الاسم (إنجليزي)', 'Name (EN)'])}</label>
        <input name="name_en" required maxLength={48} defaultValue={item?.name_en} className={`ltr-term ${INPUT}`} />
      </div>
      {item ? (
        <>
          <input type="hidden" name="slug" value={item.slug} />
          <input type="hidden" name="type" value={item.type} />
        </>
      ) : (
        <>
          <div>
            <label className={LABEL}>{tr(['Slug (ثابت بعد الحفظ)', 'Slug (fixed after saving)'])}</label>
            <input name="slug" required placeholder="nile-gold" className={`ltr-term ${INPUT}`} />
          </div>
          <div>
            <label className={LABEL}>{tr(['النوع (ثابت بعد الحفظ)', 'Type (fixed after saving)'])}</label>
            <select name="type" className={INPUT}>
              {COSMETIC_TYPES.map((v) => (
                <option key={v} value={v}>{tr(TYPES[v] ?? [v, v])}</option>
              ))}
            </select>
          </div>
        </>
      )}
      <div>
        <label className={LABEL}>{tr(['الندرة', 'Rarity'])}</label>
        <select name="rarity" defaultValue={item?.rarity} className={INPUT}>
          {COSMETIC_RARITIES.map((v) => (
            <option key={v} value={v}>{tr(RARITIES[v] ?? [v, v])}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={LABEL}>{tr(['طريقة البيع', 'Sold for'])}</label>
        <select name="price_kind" defaultValue={item ? priceKindOf(item) : 'coins'} className={INPUT}>
          {PRICE_KINDS.map((v) => (
            <option key={v} value={v}>{tr(PRICES[v] ?? [v, v])}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={LABEL}>{tr(['السعر أو الرقم المطلوب', 'Price or number to reach'])}</label>
        <input name="price" type="number" min={0} step="0.01" defaultValue={item?.price_coins ?? item?.price_egp ?? item?.unlock?.value ?? ''} className={INPUT} />
      </div>
      <div>
        <label className={LABEL}>{tr(['شرط الفتح (لو بالتقدم)', 'Requirement (if by progress)'])}</label>
        <select name="unlock_kind" defaultValue={item?.unlock?.kind ?? 'level'} className={INPUT}>
          {UNLOCK_KINDS.map((v) => (
            <option key={v} value={v}>{tr(UNLOCKS[v] ?? [v, v])}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={LABEL}>{tr(['أو بكام إعلان؟ (0 = لأ)', 'Or how many ads? (0 = no)'])}</label>
        <input name="ad_views" type="number" min={0} max={50} required defaultValue={item?.price_ads ?? 0} className={INPUT} />
      </div>
      <div>
        <label className={LABEL}>{tr(['الترتيب', 'Order'])}</label>
        <input name="sort_order" type="number" min={0} max={10000} required defaultValue={item?.sort_order ?? 100} className={INPUT} />
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL}>{tr(['ألوان التدرج (2–4)', 'Gradient colours (2–4)'])}</label>
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <input key={i} name="stops" defaultValue={p.stops?.at(i) ?? ''} placeholder="#7C3AED" aria-label={`${tr(['لون', 'Colour'])} ${i + 1}`} className={`ltr-term ${INPUT}`} />
          ))}
        </div>
      </div>
      <div>
        <label className={LABEL}>{tr(['لون التوهج', 'Glow colour'])}</label>
        <input name="glow" defaultValue={p.glow ?? ''} placeholder="#FBBF24" className={`ltr-term ${INPUT}`} />
      </div>
      <div>
        <label className={LABEL}>{tr(['لون النص (للقب)', 'Text colour (titles)'])}</label>
        <input name="text_color" defaultValue={p.textColor ?? ''} placeholder="#FDE68A" className={`ltr-term ${INPUT}`} />
      </div>
      <div>
        <label className={LABEL}>{tr(['الزخرفة', 'Ornament'])}</label>
        <select name="ornament" defaultValue={p.ornament ?? 'none'} className={`ltr-term ${INPUT}`}>
          {ORNAMENTS.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={LABEL}>{tr(['أيقونة الشارة', 'Badge icon'])}</label>
        <input name="icon" defaultValue={p.icon ?? ''} placeholder="crown / shield / chart" className={`ltr-term ${INPUT}`} />
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL}>{tr(['رابط صورة القطعة على الشخصية (اختياري، WebP متحرك ينفع)', 'Picture on the character (optional, animated WebP works)'])}</label>
        <input name="layer_url" type="url" defaultValue={p.layerAssetUrl ?? ''} placeholder="https://" className={`ltr-term ${INPUT}`} />
      </div>
      {!item || item.type === 'skin' ? (
        <div className="sm:col-span-2">
          <label className={LABEL}>{tr(['رابط السكن المتحرك (اختياري، mp4 أو WebP متحرك)', 'Moving skin link (optional, mp4 or animated WebP)'])}</label>
          <input name="live_url" type="url" defaultValue={p.liveVideoUrl ?? ''} placeholder="https://" className={`ltr-term ${INPUT}`} />
        </div>
      ) : null}
      <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink">
        <input type="checkbox" name="animated" defaultChecked={p.animated ?? false} />
        {tr(['متحرك', 'Animated'])}
      </label>
    </>
  );
}

/** Adds an item, or edits one, in a panel over the list. What was typed stays when the server refuses it. */
export function ShopEditor({ isAr, item, onClose, onSaved }: { isAr: boolean; item: ShopItemRow | null; onClose: () => void; onSaved: (state: ShopActionState) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [state, save, pending] = useActionState(async (previous: ShopActionState, fd: FormData) => {
    const next = await saveShopItemAction(previous, fd).catch((): ShopActionState => ({ ok: false, code: 'network', at: Date.now() }));
    if (next?.ok) onSaved(next);
    return next;
  }, null);
  useEffect(() => {
    if (!box.current?.open) box.current?.showModal();
  }, []);
  const tr = (pair: Pair) => pair[isAr ? 0 : 1];
  const title = item ? tr([`تعديل: ${item.name_ar}`, `Edit: ${item.name_en}`]) : tr(['منتج جديد', 'New item']);
  return (
    <dialog ref={box} className="drawer" aria-label={title} onClose={onClose}>
      {/* onSubmit, because a form `action` empties the fields after every answer, a refusal too. */}
      <form
        className="flex h-full flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => save(fd));
        }}
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="truncate text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={tr(['إغلاق', 'Close'])} className="btn-quiet size-9 p-0"><X aria-hidden className="size-4" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {state && !state.ok ? <p role="alert" className="mb-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-red-200">{tr(ERRORS[state.code] ?? ['حصلت مشكلة ومتحفظش حاجة. جرّب تاني.', 'Something went wrong and nothing was saved. Try again.'])}</p> : null}
          {item ? <input type="hidden" name="id" value={item.id} /> : <p className="mb-4 text-sm text-muted">{tr(['المنتج بيتحفظ مخفي. راجع شكله وبعدين اظهره.', 'The item is saved as hidden. Check it, then show it.'])}</p>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Fields isAr={isAr} item={item ?? undefined} />
          </div>
        </div>
        <footer className="flex justify-end gap-2 border-t border-line px-5 py-4">
          <button type="button" onClick={onClose} className="btn-quiet px-4 text-sm">{tr(['إلغاء', 'Cancel'])}</button>
          <button type="submit" disabled={pending} className="btn-esports disabled:opacity-60">{pending ? tr(['بيتحفظ...', 'Saving...']) : item ? tr(['حفظ التعديل', 'Save changes']) : tr(['حفظ كمخفي', 'Save as hidden'])}</button>
        </footer>
      </form>
    </dialog>
  );
}
