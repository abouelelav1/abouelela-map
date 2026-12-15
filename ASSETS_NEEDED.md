# ASSETS_NEEDED — صور تطبيق ABOUELELA MAP

> الملف ده **بيتولد تلقائياً** من `scripts/asset-manifest.cjs` (من داتا الأبطال والمعدات والكوزمتكس والمتاجر). متعدلوش بإيدك — أي تعديل هيتمسح. لتغيير المقاسات أو الأماكن عدّل `apps/mobile/src/assets/asset-slots.json`.

## إزاي تضيف صورة

1. انسخ الصورة في المسار المكتوب **بالظبط** جوه `apps/mobile/assets/images/` (الاسم بحروف صغيرة).
2. أي امتداد من `.jpg` / `.jpeg` / `.png` / `.webp` شغال — الاسم بس اللي لازم يطابق. الامتداد المكتوب في الجدول هو المُفضّل.
3. لو `npm start` شغال: الصورة بتظهر في التطبيق لوحدها خلال ثانية. لو مش شغال: أول ما تشغله، أو شغّل `npm run assets` من `apps/mobile`.
4. أي صورة لسه متنسختش بيظهر مكانها Fallback داكن أنيق، فالتطبيق شغال وكامل في الحالتين.
5. بعد النسخ ارجع للملف ده: هتلاقي الصورة اتعلّم عليها ✅، ولو النسبة غلط هيظهر ⚠️.

## حقوق الصور (مهم)

- **ممنوع** صور Moonton الرسمية (Splash art، أيقونات المعدات والسبلز والإمبلمات من اللعبة) إلا بعد تصريح مكتوب. استخدم رسومات أصلية أو مرخّصة بس.
- لوجوهات المتاجر الشريكة بإذن الشريك بس. الشركاء والعروض الحالية **تجريبية (Sample)** فصورهم اختيارية.
- الألقاب (Titles) نص بس — مالهاش صور.

## الملخص

- **صور أساسية ناقصة:** 71

| القسم | الفولدر | النسبة | المقاس | الصيغة | الموجود |
| --- | --- | --- | --- | --- | --- |
| صور الأبطال (بورتريه) | `heroes/` | 1:1 | 1024×1024 | .jpg | 0/12 |
| بانر صفحة البطل (اختياري) | `heroes/` | 16:9 | 1920×1080 | .jpg | 0/12 (اختياري) |
| أيقونات المعدات | `items/` | 1:1 | 512×512 | .png (شفاف) | 0/28 |
| أيقونات الإمبلم | `emblems/` | 1:1 | 512×512 | .png (شفاف) | 0/6 |
| أيقونات سبلز المعركة | `spells/` | 1:1 | 512×512 | .png (شفاف) | 0/10 |
| إطارات الأفاتار (Borders) | `borders/` | 1:1 | 1024×1024 | .png (شفاف) | 0/5 |
| ثيمات البروفايل | `themes/` | 16:9 | 1920×1080 | .jpg | 0/5 |
| بانرات البروفايل | `profile-banners/` | 4:1 | 1600×400 | .jpg | 0/2 |
| الشارات (Badges) | `badges/` | 1:1 | 256×256 | .png (شفاف) | 0/3 |
| صور العروض (المتاجر الشريكة) | `offers/` | 1:1 | 800×800 | .jpg | 0/5 (اختياري) |
| لوجوهات المتاجر الشريكة | `partners/` | 1:1 | 512×512 | .png (شفاف) | 0/3 (اختياري) |

## الأصول الأساسية للهوية (موجودة — متغيرش أسماءها)

| الحالة | المسار | النسبة | المقاس | بتظهر في |
| --- | --- | --- | --- | --- |
| ✅ موجودة | `app-icon.jpg` | 1:1 | 2048×2048 | أيقونة التطبيق (app.json)، أيقونة أندرويد التكيفية، شاشة البداية، favicon الويب، لوجو شاشة الترحيب |
| ✅ موجودة | `home-spotlight-banner.jpg` | 16:9 | 2720×1530 | خلفية كارت بطل الميتا في الرئيسية |
| ✅ موجودة | `cosmetics-store-banner.jpg` | 16:9 | 2720×1530 | بانر متجر الستايل |

## التفاصيل

### صور الأبطال (بورتريه) — Hero portraits

- **المسار:** `apps/mobile/assets/images/heroes/{id}.jpg`
- **المقاس:** 1024×1024 — **النسبة:** 1:1
- **بتظهر في:** كروت الأبطال، الأفاتار الدائري، الدرافت، الكاونترات، رأس صفحة البطل لو مفيش بانر
- **ملاحظات:** الوش في الثلث العلوي من الصورة (العرض بيقص من تحت). خلفية داكنة.
- **لحد ما الصورة تتنسخ:** رسمة SVG داكنة بلون دور البطل

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `heroes/tigreal.jpg` | تيجريال · Tigreal |  |
| ⬜ ناقصة | `heroes/franco.jpg` | فرانكو · Franco |  |
| ⬜ ناقصة | `heroes/chou.jpg` | تشو · Chou |  |
| ⬜ ناقصة | `heroes/balmond.jpg` | بالموند · Balmond |  |
| ⬜ ناقصة | `heroes/saber.jpg` | سيبر · Saber |  |
| ⬜ ناقصة | `heroes/ling.jpg` | لينج · Ling |  |
| ⬜ ناقصة | `heroes/eudora.jpg` | يودورا · Eudora |  |
| ⬜ ناقصة | `heroes/kagura.jpg` | كاجورا · Kagura |  |
| ⬜ ناقصة | `heroes/layla.jpg` | ليلى · Layla |  |
| ⬜ ناقصة | `heroes/miya.jpg` | ميا · Miya |  |
| ⬜ ناقصة | `heroes/rafaela.jpg` | رافاييلا · Rafaela |  |
| ⬜ ناقصة | `heroes/estes.jpg` | إستس · Estes |  |

### بانر صفحة البطل (اختياري) — Hero page banners (optional)

- **المسار:** `apps/mobile/assets/images/heroes/{id}-banner.jpg`
- **المقاس:** 1920×1080 — **النسبة:** 16:9
- **بتظهر في:** رأس صفحة تفاصيل البطل. لو مش موجود بيتعرض البورتريه.
- **ملاحظات:** البطل على الشمال وفراغ داكن على اليمين علشان النص العربي.
- **لحد ما الصورة تتنسخ:** رسمة SVG داكنة بلون دور البطل

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `heroes/tigreal-banner.jpg` | تيجريال · Tigreal |  |
| ⬜ ناقصة | `heroes/franco-banner.jpg` | فرانكو · Franco |  |
| ⬜ ناقصة | `heroes/chou-banner.jpg` | تشو · Chou |  |
| ⬜ ناقصة | `heroes/balmond-banner.jpg` | بالموند · Balmond |  |
| ⬜ ناقصة | `heroes/saber-banner.jpg` | سيبر · Saber |  |
| ⬜ ناقصة | `heroes/ling-banner.jpg` | لينج · Ling |  |
| ⬜ ناقصة | `heroes/eudora-banner.jpg` | يودورا · Eudora |  |
| ⬜ ناقصة | `heroes/kagura-banner.jpg` | كاجورا · Kagura |  |
| ⬜ ناقصة | `heroes/layla-banner.jpg` | ليلى · Layla |  |
| ⬜ ناقصة | `heroes/miya-banner.jpg` | ميا · Miya |  |
| ⬜ ناقصة | `heroes/rafaela-banner.jpg` | رافاييلا · Rafaela |  |
| ⬜ ناقصة | `heroes/estes-banner.jpg` | إستس · Estes |  |

### أيقونات المعدات — Item icons

- **المسار:** `apps/mobile/assets/images/items/{id}.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** دليل المعدات، البيلدات، صانع البيلد، الكاونترات
- **ملاحظات:** بتتعرض جوه دايرة متوهجة، فخلي الأيقونة في النص بهامش بسيط.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `items/dagger.png` | الخنجر · Dagger |  |
| ⬜ ناقصة | `items/legion-sword.png` | سيف الفيلق · Legion Sword |  |
| ⬜ ناقصة | `items/book-of-sages.png` | كتاب الحكماء · Book of Sages |  |
| ⬜ ناقصة | `items/power-crystal.png` | بلورة القوة · Power Crystal |  |
| ⬜ ناقصة | `items/vitality-crystal.png` | بلورة الحيوية · Vitality Crystal |  |
| ⬜ ناقصة | `items/leather-jerkin.png` | السترة الجلدية · Leather Jerkin |  |
| ⬜ ناقصة | `items/magic-resist-cloak.png` | عباءة مقاومة السحر · Magic Resist Cloak |  |
| ⬜ ناقصة | `items/boots.png` | الحذاء · Boots |  |
| ⬜ ناقصة | `items/blade-of-despair.png` | Blade of Despair — نصل اليأس · Blade of Despair |  |
| ⬜ ناقصة | `items/berserkers-fury.png` | Berserker's Fury — غضب المحارب · Berserker's Fury |  |
| ⬜ ناقصة | `items/windtalker.png` | Windtalker — محدّث الرياح · Windtalker |  |
| ⬜ ناقصة | `items/sea-halberd.png` | Sea Halberd — رمح البحر · Sea Halberd |  |
| ⬜ ناقصة | `items/endless-battle.png` | Endless Battle — المعركة اللانهائية · Endless Battle |  |
| ⬜ ناقصة | `items/malefic-roar.png` | Malefic Roar — الزئير الخبيث · Malefic Roar |  |
| ⬜ ناقصة | `items/holy-crystal.png` | Holy Crystal — البلورة المقدسة · Holy Crystal |  |
| ⬜ ناقصة | `items/lightning-truncheon.png` | Lightning Truncheon — هراوة البرق · Lightning Truncheon |  |
| ⬜ ناقصة | `items/genius-wand.png` | Genius Wand — عصا العبقري · Genius Wand |  |
| ⬜ ناقصة | `items/enchanted-talisman.png` | Enchanted Talisman — التعويذة المسحورة · Enchanted Talisman |  |
| ⬜ ناقصة | `items/dominance-ice.png` | Dominance Ice — جليد الهيمنة · Dominance Ice |  |
| ⬜ ناقصة | `items/antique-cuirass.png` | Antique Cuirass — الدرع العتيق · Antique Cuirass |  |
| ⬜ ناقصة | `items/athenas-shield.png` | Athena's Shield — درع أثينا · Athena's Shield |  |
| ⬜ ناقصة | `items/immortality.png` | Immortality — الخلود · Immortality |  |
| ⬜ ناقصة | `items/oracle.png` | Oracle — العرّافة · Oracle |  |
| ⬜ ناقصة | `items/swift-boots.png` | Swift Boots — الحذاء السريع · Swift Boots |  |
| ⬜ ناقصة | `items/tough-boots.png` | Tough Boots — الحذاء المتين · Tough Boots |  |
| ⬜ ناقصة | `items/magic-shoes.png` | Magic Shoes — الحذاء السحري · Magic Shoes |  |
| ⬜ ناقصة | `items/ice-retribution.png` | Ice Retribution — ريتريبيوشن الجليد · Ice Retribution |  |
| ⬜ ناقصة | `items/conceal.png` | Conceal — بركة التخفي (رومر) · Conceal (Roaming) |  |

### أيقونات الإمبلم — Emblem icons

- **المسار:** `apps/mobile/assets/images/emblems/{id}.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** صفحة الإمبلمات، العرض السريع، دليل اللاينات
- **ملاحظات:** بتتعرض جوه دايرة.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `emblems/tank-emblem.png` | إمبلم التانك · Tank Emblem |  |
| ⬜ ناقصة | `emblems/fighter-emblem.png` | إمبلم الفايتر · Fighter Emblem |  |
| ⬜ ناقصة | `emblems/assassin-emblem.png` | إمبلم الأساسن · Assassin Emblem |  |
| ⬜ ناقصة | `emblems/mage-emblem.png` | إمبلم الميدج · Mage Emblem |  |
| ⬜ ناقصة | `emblems/marksman-emblem.png` | إمبلم الماركسمان · Marksman Emblem |  |
| ⬜ ناقصة | `emblems/support-emblem.png` | إمبلم السابورت · Support Emblem |  |

### أيقونات سبلز المعركة — Battle spell icons

- **المسار:** `apps/mobile/assets/images/spells/{id}.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** صفحة السبلز، العرض السريع، دليل اللاينات
- **ملاحظات:** بتتعرض جوه دايرة.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `spells/flicker.png` | Flicker — فليكر · Flicker |  |
| ⬜ ناقصة | `spells/retribution.png` | Retribution — ريتريبيوشن · Retribution |  |
| ⬜ ناقصة | `spells/execute.png` | Execute — إكسكيوت · Execute |  |
| ⬜ ناقصة | `spells/purify.png` | Purify — بيوريفاي · Purify |  |
| ⬜ ناقصة | `spells/sprint.png` | Sprint — سبرينت · Sprint |  |
| ⬜ ناقصة | `spells/vengeance.png` | Vengeance — فينجنس · Vengeance |  |
| ⬜ ناقصة | `spells/aegis.png` | Aegis — إيجيس · Aegis |  |
| ⬜ ناقصة | `spells/petrify.png` | Petrify — بيتريفاي · Petrify |  |
| ⬜ ناقصة | `spells/flameshot.png` | Flameshot — فليم شوت · Flameshot |  |
| ⬜ ناقصة | `spells/inspire.png` | Inspire — إنسباير · Inspire |  |

### إطارات الأفاتار (Borders) — Avatar borders

- **المسار:** `apps/mobile/assets/images/borders/{id}.png`
- **المقاس:** 1024×1024 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** متجر الستايل، كارت اللاعب في البروفايل
- **ملاحظات:** PNG شفاف. الدايرة الفاضية في النص قطرها حوالي 74% من عرض الصورة (الأفاتار بيظهر منها).
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `borders/mythic-gold.png` | ذهبي أسطوري · Mythic Gold |  |
| ⬜ ناقصة | `borders/cyber-purple.png` | بنفسجي سايبر · Cyber Purple |  |
| ⬜ ناقصة | `borders/crimson-flame.png` | لهب قرمزي · Crimson Flame |  |
| ⬜ ناقصة | `borders/emerald-void.png` | فراغ زمردي · Emerald Void |  |
| ⬜ ناقصة | `borders/polished-steel.png` | فولاذ لامع · Polished Steel |  |

### ثيمات البروفايل — Profile themes

- **المسار:** `apps/mobile/assets/images/themes/{id}.jpg`
- **المقاس:** 1920×1080 — **النسبة:** 16:9
- **بتظهر في:** خلفية كارت اللاعب، كروت الثيمات في المتجر
- **ملاحظات:** خلفية داكنة من غير نص، والتفاصيل المهمة في النص (الأطراف بتتقص).
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `themes/obsidian-royal.jpg` | أوبسيديان ملكي · Obsidian Royal |  |
| ⬜ ناقصة | `themes/purple-storm.jpg` | عاصفة بنفسجي · Purple Storm |  |
| ⬜ ناقصة | `themes/golden-throne.jpg` | عرش الذهب · Golden Throne |  |
| ⬜ ناقصة | `themes/crimson-arena.jpg` | حلبة قرمزية · Crimson Arena |  |
| ⬜ ناقصة | `themes/emerald-jungle.jpg` | أدغال الزمرد · Emerald Jungle |  |

### بانرات البروفايل — Profile banners

- **المسار:** `apps/mobile/assets/images/profile-banners/{id}.jpg`
- **المقاس:** 1600×400 — **النسبة:** 4:1
- **بتظهر في:** الشريط اللي فوق كارت اللاعب، كروت البانرات في المتجر
- **ملاحظات:** شريط عريض. سيب النص الشمال أهدى شوية علشان الأفاتار بيقعد قريب منه.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `profile-banners/galaxy-stars.jpg` | نجوم المجرة · Galaxy Stars |  |
| ⬜ ناقصة | `profile-banners/golden-dawn.jpg` | شروق الذهب · Golden Dawn |  |

### الشارات (Badges) — Badges

- **المسار:** `apps/mobile/assets/images/badges/{id}.png`
- **المقاس:** 256×256 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** كارت اللاعب، كروت الشارات في المتجر
- **ملاحظات:** PNG شفاف، شكل واضح حتى لو اتعرض 30px.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `badges/meta-analyst.png` | محلل الميتا · Meta Analyst |  |
| ⬜ ناقصة | `badges/counter-master.png` | بطل الكاونتر · Counter Master |  |
| ⬜ ناقصة | `badges/founder.png` | مؤسس · Founder |  |

### صور العروض (المتاجر الشريكة) — Partner offer art

- **المسار:** `apps/mobile/assets/images/offers/{id}.jpg`
- **المقاس:** 800×800 — **النسبة:** 1:1
- **بتظهر في:** كروت العروض في المتاجر وصفحة العرض
- **ملاحظات:** للعروض الحقيقية بعد التعاقد. العروض الحالية تجريبية (Sample) فالصور اختيارية.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `offers/sample-offer-diamonds.jpg` | خصم 10% على شحن الدايموند · 10% off diamond top-ups | تجريبي (Sample) |
| ⬜ ناقصة | `offers/sample-offer-triggers.jpg` | باكدج تريجرز للموبايل · Shoulder triggers bundle | تجريبي (Sample) |
| ⬜ ناقصة | `offers/sample-offer-cooler.jpg` | مروحة تبريد موبايل + كابل هدية · Phone cooler + free cable | تجريبي (Sample) |
| ⬜ ناقصة | `offers/sample-offer-cafe.jpg` | ساعتين بسعر ساعة · 2 hours for the price of 1 | تجريبي (Sample) |
| ⬜ ناقصة | `offers/sample-offer-cup.jpg` | اشتراك بطولة 5v5 آخر الأسبوع · Weekend 5v5 cup entry | تجريبي (Sample) |

### لوجوهات المتاجر الشريكة — Partner logos

- **المسار:** `apps/mobile/assets/images/partners/{id}-logo.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** قسم "عن المتجر" في صفحة العرض
- **ملاحظات:** لوجو الشريك بإذنه بس. الشركاء الحاليين تجريبيين (Sample) فاللوجوهات اختيارية.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ⬜ ناقصة | `partners/sample-arena-hub-logo.png` | أرينا هَب (تجريبي) · Arena Hub (Sample) | تجريبي (Sample) |
| ⬜ ناقصة | `partners/sample-pixel-corner-logo.png` | بيكسل كورنر (تجريبي) · Pixel Corner (Sample) | تجريبي (Sample) |
| ⬜ ناقصة | `partners/sample-nile-cafe-logo.png` | كافيه النيل للجيمنج (تجريبي) · Nile Gaming Café (Sample) | تجريبي (Sample) |
