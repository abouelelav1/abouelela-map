/** Words of the shop pages. */
export type Pair = readonly [ar: string, en: string];
export const TYPES: Record<string, Pair> = {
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
export const UNLOCKS: Record<string, Pair> = {
  level: ['المستوى', 'Level'],
  missions: ['مهام مستلمة', 'Missions claimed'],
  streak: ['أيام ورا بعض', 'Day streak'],
  achievements: ['إنجازات', 'Achievements'],
};
export const PRICES: Record<string, Pair> = {
  coins: ['كوينز', 'Coins'],
  egp: ['Google Play (جنيه)', 'Google Play (EGP)'],
  progress: ['بالتقدم (مستوى / مهام…)', 'By progress (level / missions…)'],
  reward: ['مكافأة بس (من غير سعر)', 'Reward only (no price)'],
};
/** The same words players see in the app. */
export const RARITIES: Record<string, Pair> = {
  common: ['عادي', 'Common'],
  rare: ['نادر', 'Rare'],
  epic: ['ملحمي', 'Epic'],
  legendary: ['أسطوري', 'Legendary'],
  mythic: ['خرافي', 'Mythic'],
  sssr: ['SSSR', 'SSSR'],
};
export const ERRORS: Record<string, Pair> = {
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
