import { COSMETIC_RARITIES, COSMETIC_TYPES, UNLOCK_KINDS, type CosmeticPreviewConfig } from '@abouelela/shared';
import { redirect } from 'next/navigation';

import { StatKpiCard, StatusPill } from '@/components/EsportsUi';
import { createShopItemAction, toggleShopItemAction, updateShopItemAction } from '@/features/shop/actions';
import { ORNAMENTS, PRICE_KINDS, priceKindOf } from '@/features/shop/domain/shop';
import { loadShopItems, type ShopItemRow } from '@/features/shop/repository';
import { requireAdmin } from '@/lib/auth/session';
import { getI18n } from '@/lib/i18n/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const INPUT = 'w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-sm text-ink';
const LABEL = 'mb-1 block text-xs font-semibold text-muted';

type Pair = readonly [ar: string, en: string];
const TYPES: Record<string, Pair> = {
  avatar_border: ['إطار الصورة', 'Avatar frame'],
  profile_theme: ['ثيم الكارت', 'Card theme'],
  banner: ['بانر', 'Banner'],
  title: ['لقب', 'Title'],
  badge: ['شارة', 'Badge'],
  helmet: ['خوذة', 'Helmet'],
  armor: ['درع', 'Armor'],
  weapon: ['سلاح', 'Weapon'],
  wings: ['أجنحة', 'Wings'],
  aura: ['هالة', 'Aura'],
  name_style: ['ستايل الاسم', 'Name style'],
  skin: ['سكن الشخصية', 'Character skin'],
  nameplate: ['شريط الاسم', 'Nameplate'],
};
const UNLOCKS: Record<string, Pair> = {
  level: ['المستوى', 'Level'],
  missions: ['مهام مستلمة', 'Missions claimed'],
  streak: ['أيام ورا بعض', 'Day streak'],
  achievements: ['إنجازات', 'Achievements'],
};
const PRICES: Record<string, Pair> = {
  coins: ['كوينز', 'Coins'],
  egp: ['Google Play (جنيه)', 'Google Play (EGP)'],
  progress: ['بالتقدم (مستوى / مهام…)', 'By progress (level / missions…)'],
  reward: ['مكافأة بس (من غير سعر)', 'Reward only (no price)'],
};
const NOTICES: Record<string, Pair> = {
  created: ['اتضاف المنتج وهو مخفي. راجع شكله وبعدين اضغط "إظهار".', 'Item added as hidden. Check it, then press "Show".'],
  updated: ['اتحفظ التعديل.', 'Changes saved.'],
  shown: ['المنتج ظاهر في المتجر.', 'The item is live in the shop.'],
  hidden: ['المنتج اتخفى. اللي اشتراه محتفظ بيه.', 'The item is hidden. Owners keep it.'],
};
const ERRORS: Record<string, Pair> = {
  bad_slug: ['الـ slug حروف إنجليزي صغيرة وأرقام وشرطة (3–64).', 'Slug: lowercase letters, digits and dashes (3–64).'],
  bad_name: ['الاسم بالعربي والإنجليزي مطلوب (2–48 حرف).', 'Arabic and English names are required (2–48).'],
  bad_type: ['اختار نوع من القايمة.', 'Choose a type.'],
  bad_rarity: ['اختار ندرة من القايمة.', 'Choose a rarity.'],
  bad_ads: ['عدد الإعلانات من 0 لـ 50.', 'Ads: 0 to 50.'],
  bad_price: ['السعر لازم يكون أكبر من صفر، والكوينز رقم صحيح.', 'The price must be above zero; Coins are whole numbers.'],
  bad_unlock: ['اختار شرط الفتح، والرقم صحيح من 1 لـ 99999.', 'Choose the requirement; the number is 1 to 99999.'],
  bad_layer: ['رابط الصورة لازم يبدأ بـ https://', 'The picture link must start with https://'],
  bad_color: ['الألوان بصيغة ‎#RRGGBB‎.', 'Colours use #RRGGBB.'],
  bad_stops: ['محتاج من لونين لـ 4 ألوان. اللقب محتاج لون نص.', 'Use 2–4 colours. A title needs a text colour.'],
  bad_live: ['رابط السكن المتحرك للسكنات بس، ويبدأ بـ https وينتهي بـ webp أو gif أو mp4.', 'The moving link is for skins only: https, ending in webp, gif or mp4.'],
  bad_icon: ['اسم الأيقونة حروف إنجليزي صغيرة.', 'Icon name: lowercase letters.'],
  bad_sort_order: ['الترتيب رقم صحيح من 0 لـ 10000.', 'Order is a whole number, 0–10000.'],
  duplicate: ['فيه منتج بنفس الـ slug.', 'An item with this slug exists.'],
  forbidden: ['مش مسموحلك تعمل التعديل ده.', 'You are not allowed to do this.'],
  not_found: ['المنتج مش موجود.', 'Item not found.'],
};

function Swatch({ p }: { p: CosmeticPreviewConfig }) {
  const stops = p.stops ?? [];
  return (
    <div
      aria-hidden
      className="flex size-12 shrink-0 items-center justify-center rounded-full border border-line text-sm font-bold"
      style={{ background: stops.length ? `linear-gradient(135deg, ${stops.join(', ')})` : undefined, color: p.textColor, boxShadow: p.glow ? `0 0 14px ${p.glow}66` : undefined }}
    >
      {p.textColor ? 'Aa' : null}
    </div>
  );
}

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
        <select name="rarity" defaultValue={item?.rarity} className={`ltr-term ${INPUT}`}>
          {COSMETIC_RARITIES.map((v) => (
            <option key={v} value={v}>{v}</option>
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
      <div className="md:col-span-2">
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
      <div className="md:col-span-2">
        <label className={LABEL}>{tr(['رابط صورة القطعة على الشخصية (اختياري، WebP متحرك ينفع)', 'Picture on the character (optional, animated WebP works)'])}</label>
        <input name="layer_url" type="url" defaultValue={p.layerAssetUrl ?? ''} placeholder="https://" className={`ltr-term ${INPUT}`} />
      </div>
      {!item || item.type === 'skin' ? (
        <div className="md:col-span-2">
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

export default async function ShopAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { locale } = await getI18n();
  const isAr = locale === 'ar';
  const tr = (pair: Pair) => pair[isAr ? 0 : 1];
  const sp = await searchParams;
  const notice = typeof sp.notice === 'string' ? NOTICES[sp.notice] : undefined;
  const errorCode = typeof sp.error === 'string' ? sp.error : null;
  const editId = typeof sp.edit === 'string' ? sp.edit : null;

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const loaded = await loadShopItems(db);
  if (!loaded.ok) {
    return <div className="card p-6 text-sm text-danger">{tr(['مقدرناش نحمّل المتجر. حدّث الصفحة وجرّب تاني.', 'Could not load the shop. Refresh and try again.'])}</div>;
  }
  const items = loaded.data;

  return (
    <div className="space-y-8">
      <div className="card-highlight p-6">
        <h1 className="font-display text-2xl font-bold text-white">{tr(['متجر الستايل', 'Style shop'])}</h1>
        <p className="mt-1 text-sm text-purple-100/90">
          {tr([
            'لكل منتج سعر واحد: كوينز أو Google Play أو فتح بالتقدم أو مكافأة بس. الشراء من Google Play لسه مش مفعّل، فالمنتجات دي بتظهر "قريبًا".',
            'Each item has one price: Coins, Google Play, progress, or reward only. Google Play buying is not live yet, so those items show as "soon".',
          ])}
        </p>
      </div>

      {notice ? <div role="status" className="rounded-xl border border-success/40 bg-success/15 px-4 py-3 text-sm font-semibold text-success">{tr(notice)}</div> : null}
      {errorCode ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-danger/15 px-4 py-3 text-sm font-semibold text-danger">
          {tr(ERRORS[errorCode] ?? ['حصلت مشكلة ومتحفظش حاجة. جرّب تاني.', 'Something went wrong and nothing was saved. Try again.'])}
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatKpiCard title={tr(['كل المنتجات', 'Items'])} value={items.length} accent="purple" />
        <StatKpiCard title={tr(['ظاهر في المتجر', 'Live in the shop'])} value={items.filter((i) => i.is_active).length} accent="green" />
        <StatKpiCard title={tr(['بالكوينز', 'Sold for Coins'])} value={items.filter((i) => i.price_coins !== null).length} accent="gold" />
      </section>

      <details className="card p-6" open={errorCode !== null && editId === null}>
        <summary className="font-display cursor-pointer text-lg font-bold text-ink">{tr(['+ منتج جديد', '+ New item'])}</summary>
        <form action={createShopItemAction} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
          <Fields isAr={isAr} />
          <div className="flex justify-end md:col-span-4">
            <button type="submit" className="btn-esports">{tr(['حفظ كمخفي', 'Save as hidden'])}</button>
          </div>
        </form>
      </details>

      {items.length === 0 ? <div className="card-plain p-6 text-sm text-muted">{tr(['المتجر فاضي. ضيف أول منتج من فوق.', 'The shop is empty. Add the first item above.'])}</div> : null}
      {COSMETIC_TYPES.map((type) => {
        const list = items.filter((i) => i.type === type);
        if (!list.length) return null;
        return (
          <section key={type} className="space-y-3">
            <h2 className="font-display text-lg font-bold text-ink">{tr(TYPES[type] ?? [type, type])}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {list.map((item) => (
                <div key={item.id} className={item.is_active ? 'card p-5' : 'card-plain p-5'}>
                  <div className="flex items-center gap-4">
                    <Swatch p={item.preview_config_json} />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-ink">{isAr ? item.name_ar : item.name_en}</h3>
                      <p className="ltr-term text-xs text-faint">{item.slug} • {item.rarity} • #{item.sort_order}</p>
                    </div>
                    <StatusPill tone={item.price_coins !== null ? 'gold' : 'muted'}>
                      {item.price_coins !== null ? `${item.price_coins} Coins` : item.price_egp !== null ? `${item.price_egp} EGP` : item.unlock ? `${tr(UNLOCKS[item.unlock.kind] ?? ['', ''])} ${item.unlock.value}` : tr(['مكافأة', 'Reward'])}
                    </StatusPill>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <form action={toggleShopItemAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="next_active" value={String(!item.is_active)} />
                      <button type="submit" className="btn-esports text-xs">{item.is_active ? tr(['إخفاء', 'Hide']) : tr(['إظهار', 'Show'])}</button>
                    </form>
                    {!item.is_active ? <span className="text-xs text-muted">{tr(['مخفي عن اللاعبين', 'Hidden from players'])}</span> : null}
                  </div>
                  <details className="mt-4" open={editId === item.id}>
                    <summary className="cursor-pointer text-xs font-bold text-violet-300">{tr(['تعديل', 'Edit'])}</summary>
                    <form action={updateShopItemAction} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                      <input type="hidden" name="id" value={item.id} />
                      <Fields isAr={isAr} item={item} />
                      <div className="flex justify-end md:col-span-2">
                        <button type="submit" className="btn-gold text-xs">{tr(['حفظ التعديل', 'Save changes'])}</button>
                      </div>
                    </form>
                  </details>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
