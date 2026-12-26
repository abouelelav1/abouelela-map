# ASSETS_NEEDED — صور تطبيق MOBA PRO

> الملف ده **بيتولد تلقائياً** من `scripts/asset-manifest.cjs` (من داتا الأبطال والمعدات والكوزمتكس والمتاجر). متعدلوش بإيدك — أي تعديل هيتمسح. لتغيير المقاسات أو الأماكن عدّل `apps/mobile/src/assets/asset-slots.json`.

## إزاي تضيف صورة

1. انسخ الصورة في المسار المكتوب **بالظبط** جوه `apps/mobile/assets/images/` (الاسم بحروف صغيرة).
2. أي امتداد من `.jpg` / `.jpeg` / `.png` / `.webp` شغال — الاسم بس اللي لازم يطابق. الامتداد المكتوب في الجدول هو المُفضّل.
3. لو `npm start` شغال: الصورة بتظهر في التطبيق لوحدها خلال ثانية. لو مش شغال: أول ما تشغله، أو شغّل `npm run assets` من `apps/mobile`.
4. أي صورة لسه متنسختش بيظهر مكانها Fallback داكن أنيق، فالتطبيق شغال وكامل في الحالتين.
5. بعد النسخ ارجع للملف ده: هتلاقي الصورة اتعلّم عليها ✅، ولو النسبة غلط هيظهر ⚠️. الصور اللي جاية من حزمة اللعبة متعلّم عليها 🎮.
6. لو مسحت أو غيّرت اسم صورة والتطبيق شغال، ممكن تظهر رسالة خطأ حمرا لثانية واحدة وتختفي لوحدها بعد ما الـ manifest يتحدّث.

## حقوق الصور (مهم)

- **حزمة أيقونات اللعبة 🎮:** صور الأبطال (Portrait) والمعدات والإمبلمات والسبلز والمهارات والتالنتس مضغوطة WebP في `apps/mobile/assets/game/` من `raw-mlbb-assets/` (سكريبت `scripts/process-game-assets.ts`) بقرار من صاحب المشروع. دي صور Moonton، والتطبيق بيوضّح إنه منصة مستقلة غير رسمية وإن الصور ملك Moonton.
- أي صورة منك في المسارات تحت بتاخد الأولوية على حزمة اللعبة. صور الـ Splash والسكنات الكبيرة **مش** جوه الـ APK.
- لوجوهات المتاجر الشريكة بإذن الشريك بس. الشركاء والعروض الحالية **تجريبية (Sample)** فصورهم اختيارية.
- الألقاب (Titles) نص بس — مالهاش صور.

## الملخص

- **صور أساسية ناقصة:** 36

| القسم | الفولدر | النسبة | المقاس | الصيغة | الموجود |
| --- | --- | --- | --- | --- | --- |
| صور الأبطال (بورتريه) | `heroes/` | 1:1 | 1024×1024 | .jpg | 0/134 + 🎮 133 |
| بانر صفحة البطل (اختياري) | `heroes/` | 16:9 | 1920×1080 | .jpg | 0/134 (اختياري) |
| أيقونات المعدات | `items/` | 1:1 | 512×512 | .png (شفاف) | 1/104 + 🎮 103 |
| أيقونات الإمبلم | `emblems/` | 1:1 | 512×512 | .png (شفاف) | 0/6 + 🎮 6 |
| أيقونات سبلز المعركة | `spells/` | 1:1 | 512×512 | .png (شفاف) | 0/12 + 🎮 12 |
| إطارات الأفاتار (Borders) | `borders/` | 1:1 | 1024×1024 | .png (شفاف) | 5/24 |
| ثيمات البروفايل | `themes/` | 16:9 | 1920×1080 | .jpg | 5/5 |
| بانرات البروفايل | `profile-banners/` | 4:1 | 1600×400 | .jpg | 2/8 |
| الشارات (Badges) | `badges/` | 1:1 | 256×256 | .png (شفاف) | 3/13 |
| صور العروض (المتاجر الشريكة) | `offers/` | 1:1 | 800×800 | .jpg | 5/5 (اختياري) |
| لوجوهات المتاجر الشريكة | `partners/` | 1:1 | 512×512 | .png (شفاف) | 3/3 (اختياري) |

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
| 🎮 من حزمة اللعبة | `heroes/tigreal.jpg` | تيجريال · Tigreal | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/franco.jpg` | فرانكو · Franco | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/chou.jpg` | تشو · Chou | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/balmond.jpg` | بالموند · Balmond | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/saber.jpg` | سيبر · Saber | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/ling.jpg` | لينج · Ling | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/eudora.jpg` | يودورا · Eudora | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/kagura.jpg` | كاجورا · Kagura | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/layla.jpg` | ليلى · Layla | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/miya.jpg` | ميا · Miya | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/rafaela.jpg` | رافاييلا · Rafaela | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/estes.jpg` | إستيس · Estes | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/aamon.jpg` | آمون · Aamon | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/akai.jpg` | أكاي · Akai | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/aldous.jpg` | ألدوس · Aldous | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/alice.jpg` | أليس · Alice | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/alpha.jpg` | ألفا · Alpha | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/alucard.jpg` | ألوكارد · Alucard | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/angela.jpg` | أنجيلا · Angela | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/argus.jpg` | أرجوس · Argus | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/arlott.jpg` | أرلوت · Arlott | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/atlas.jpg` | أطلس · Atlas | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/aulus.jpg` | أولوس · Aulus | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/aurora.jpg` | أورورا · Aurora | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/badang.jpg` | بادانج · Badang | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/bane.jpg` | باين · Bane | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/barats.jpg` | باراتس · Barats | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/baxia.jpg` | باكسيا · Baxia | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/beatrix.jpg` | بياتريكس · Beatrix | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/belerick.jpg` | بيليريك · Belerick | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/benedetta.jpg` | بينيديتا · Benedetta | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/brody.jpg` | برودي · Brody | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/bruno.jpg` | برونو · Bruno | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/carmilla.jpg` | كارميلا · Carmilla | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/cecilion.jpg` | سيسيليون · Cecilion | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/change.jpg` | تشانج إي · Chang'e | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/chip.jpg` | تشيب · Chip | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/cici.jpg` | سي سي · Cici | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/claude.jpg` | كلود · Claude | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/clint.jpg` | كلينت · Clint | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/cyclops.jpg` | سايكلوبس · Cyclops | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/diggie.jpg` | ديجي · Diggie | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/dyrroth.jpg` | ديروث · Dyrroth | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/edith.jpg` | إيديث · Edith | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/esmeralda.jpg` | إزميرالدا · Esmeralda | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/fanny.jpg` | فاني · Fanny | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/faramis.jpg` | فاراميس · Faramis | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/floryn.jpg` | فلورين · Floryn | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/fredrinn.jpg` | فريدرين · Fredrinn | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/freya.jpg` | فريا · Freya | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/gatotkaca.jpg` | جاتوتكاتشا · Gatotkaca | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/gloo.jpg` | جلو · Gloo | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/gord.jpg` | جورد · Gord | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/granger.jpg` | جرانجر · Granger | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/grock.jpg` | جروك · Grock | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/guinevere.jpg` | جوينيفير · Guinevere | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/gusion.jpg` | جوسيون · Gusion | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/hanabi.jpg` | هانابي · Hanabi | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/hanzo.jpg` | هانزو · Hanzo | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/harith.jpg` | حارث · Harith | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/harley.jpg` | هارلي · Harley | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/hayabusa.jpg` | هايابوسا · Hayabusa | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/helcurt.jpg` | هيلكرت · Helcurt | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/hilda.jpg` | هيلدا · Hilda | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/hirara.jpg` | هيرارا · Hirara | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/hylos.jpg` | هايلوس · Hylos | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/irithel.jpg` | إيريثيل · Irithel | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/ixia.jpg` | إكسيا · Ixia | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/jawhead.jpg` | جوهيد · Jawhead | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/johnson.jpg` | جونسون · Johnson | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/joy.jpg` | جوي · Joy | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/julian.jpg` | جوليان · Julian | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/kadita.jpg` | كاديتا · Kadita | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/kaja.jpg` | كاجا · Kaja | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/kalea.jpg` | كاليا · Kalea | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/karina.jpg` | كارينا · Karina | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/karrie.jpg` | كاري · Karrie | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/khaleed.jpg` | خالد · Khaleed | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/khufra.jpg` | خوفرا · Khufra | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/kimmy.jpg` | كيمي · Kimmy | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/lancelot.jpg` | لانسلوت · Lancelot | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/lapu-lapu.jpg` | لابو لابو · Lapu-Lapu | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/leomord.jpg` | ليومورد · Leomord | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/lesley.jpg` | ليسلي · Lesley | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/lolita.jpg` | لوليتا · Lolita | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/lukas.jpg` | لوكاس · Lukas | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/lunox.jpg` | لونوكس · Lunox | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/luo-yi.jpg` | لو يي · Luo Yi | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/lylia.jpg` | ليليا · Lylia | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/marcel.jpg` | مارسيل · Marcel | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/martis.jpg` | مارتيس · Martis | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/masha.jpg` | ماشا · Masha | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/mathilda.jpg` | ماتيلدا · Mathilda | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/melissa.jpg` | ميليسا · Melissa | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/minotaur.jpg` | مينوتور · Minotaur | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/minsitthar.jpg` | مينسيتار · Minsitthar | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/moskov.jpg` | موسكوف · Moskov | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/nana.jpg` | نانا · Nana | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/natalia.jpg` | ناتاليا · Natalia | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/natan.jpg` | ناتان · Natan | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/nolan.jpg` | نولان · Nolan | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/novaria.jpg` | نوفاريا · Novaria | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/obsidia.jpg` | أوبسيديا · Obsidia | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/odette.jpg` | أوديت · Odette | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/paquito.jpg` | باكيتو · Paquito | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/pharsa.jpg` | فارسا · Pharsa | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/phoveus.jpg` | فوفيوس · Phoveus | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/popol-and-kupa.jpg` | بوبول وكوبا · Popol and Kupa | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/roger.jpg` | روجر · Roger | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/ruby.jpg` | روبي · Ruby | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/selena.jpg` | سيلينا · Selena | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/silvanna.jpg` | سيلفانا · Silvanna | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/sora.jpg` | سورا · Sora | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/sun.jpg` | صن · Sun | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/suyou.jpg` | سويو · Suyou | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/terizla.jpg` | تيريزلا · Terizla | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/thamuz.jpg` | ثاموز · Thamuz | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/uranus.jpg` | أورانوس · Uranus | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/vale.jpg` | ڤيل · Vale | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/valentina.jpg` | فالنتينا · Valentina | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/valir.jpg` | فالير · Valir | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/vexana.jpg` | فيكسانا · Vexana | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/wanwan.jpg` | وانوان · Wanwan | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/x-borg.jpg` | إكس بورج · X.Borg | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/xavier.jpg` | زافيير · Xavier | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/yi-sun-shin.jpg` | يي سون شين · Yi Sun-shin | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/yin.jpg` | يين · Yin | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/yu-zhong.jpg` | يو تشونج · Yu Zhong | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/yve.jpg` | إيف · Yve | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/zetian.jpg` | زيتيان · Zetian | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/zhask.jpg` | زاسك · Zhask | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/zhuxin.jpg` | تشوشين · Zhuxin | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `heroes/zilong.jpg` | زيلونج · Zilong | تقدر تستبدلها بصورة منك في نفس المسار |
| ⬜ ناقصة | `heroes/dori.jpg` | دوري · Dori |  |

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
| ⬜ ناقصة | `heroes/estes-banner.jpg` | إستيس · Estes |  |
| ⬜ ناقصة | `heroes/aamon-banner.jpg` | آمون · Aamon |  |
| ⬜ ناقصة | `heroes/akai-banner.jpg` | أكاي · Akai |  |
| ⬜ ناقصة | `heroes/aldous-banner.jpg` | ألدوس · Aldous |  |
| ⬜ ناقصة | `heroes/alice-banner.jpg` | أليس · Alice |  |
| ⬜ ناقصة | `heroes/alpha-banner.jpg` | ألفا · Alpha |  |
| ⬜ ناقصة | `heroes/alucard-banner.jpg` | ألوكارد · Alucard |  |
| ⬜ ناقصة | `heroes/angela-banner.jpg` | أنجيلا · Angela |  |
| ⬜ ناقصة | `heroes/argus-banner.jpg` | أرجوس · Argus |  |
| ⬜ ناقصة | `heroes/arlott-banner.jpg` | أرلوت · Arlott |  |
| ⬜ ناقصة | `heroes/atlas-banner.jpg` | أطلس · Atlas |  |
| ⬜ ناقصة | `heroes/aulus-banner.jpg` | أولوس · Aulus |  |
| ⬜ ناقصة | `heroes/aurora-banner.jpg` | أورورا · Aurora |  |
| ⬜ ناقصة | `heroes/badang-banner.jpg` | بادانج · Badang |  |
| ⬜ ناقصة | `heroes/bane-banner.jpg` | باين · Bane |  |
| ⬜ ناقصة | `heroes/barats-banner.jpg` | باراتس · Barats |  |
| ⬜ ناقصة | `heroes/baxia-banner.jpg` | باكسيا · Baxia |  |
| ⬜ ناقصة | `heroes/beatrix-banner.jpg` | بياتريكس · Beatrix |  |
| ⬜ ناقصة | `heroes/belerick-banner.jpg` | بيليريك · Belerick |  |
| ⬜ ناقصة | `heroes/benedetta-banner.jpg` | بينيديتا · Benedetta |  |
| ⬜ ناقصة | `heroes/brody-banner.jpg` | برودي · Brody |  |
| ⬜ ناقصة | `heroes/bruno-banner.jpg` | برونو · Bruno |  |
| ⬜ ناقصة | `heroes/carmilla-banner.jpg` | كارميلا · Carmilla |  |
| ⬜ ناقصة | `heroes/cecilion-banner.jpg` | سيسيليون · Cecilion |  |
| ⬜ ناقصة | `heroes/change-banner.jpg` | تشانج إي · Chang'e |  |
| ⬜ ناقصة | `heroes/chip-banner.jpg` | تشيب · Chip |  |
| ⬜ ناقصة | `heroes/cici-banner.jpg` | سي سي · Cici |  |
| ⬜ ناقصة | `heroes/claude-banner.jpg` | كلود · Claude |  |
| ⬜ ناقصة | `heroes/clint-banner.jpg` | كلينت · Clint |  |
| ⬜ ناقصة | `heroes/cyclops-banner.jpg` | سايكلوبس · Cyclops |  |
| ⬜ ناقصة | `heroes/diggie-banner.jpg` | ديجي · Diggie |  |
| ⬜ ناقصة | `heroes/dyrroth-banner.jpg` | ديروث · Dyrroth |  |
| ⬜ ناقصة | `heroes/edith-banner.jpg` | إيديث · Edith |  |
| ⬜ ناقصة | `heroes/esmeralda-banner.jpg` | إزميرالدا · Esmeralda |  |
| ⬜ ناقصة | `heroes/fanny-banner.jpg` | فاني · Fanny |  |
| ⬜ ناقصة | `heroes/faramis-banner.jpg` | فاراميس · Faramis |  |
| ⬜ ناقصة | `heroes/floryn-banner.jpg` | فلورين · Floryn |  |
| ⬜ ناقصة | `heroes/fredrinn-banner.jpg` | فريدرين · Fredrinn |  |
| ⬜ ناقصة | `heroes/freya-banner.jpg` | فريا · Freya |  |
| ⬜ ناقصة | `heroes/gatotkaca-banner.jpg` | جاتوتكاتشا · Gatotkaca |  |
| ⬜ ناقصة | `heroes/gloo-banner.jpg` | جلو · Gloo |  |
| ⬜ ناقصة | `heroes/gord-banner.jpg` | جورد · Gord |  |
| ⬜ ناقصة | `heroes/granger-banner.jpg` | جرانجر · Granger |  |
| ⬜ ناقصة | `heroes/grock-banner.jpg` | جروك · Grock |  |
| ⬜ ناقصة | `heroes/guinevere-banner.jpg` | جوينيفير · Guinevere |  |
| ⬜ ناقصة | `heroes/gusion-banner.jpg` | جوسيون · Gusion |  |
| ⬜ ناقصة | `heroes/hanabi-banner.jpg` | هانابي · Hanabi |  |
| ⬜ ناقصة | `heroes/hanzo-banner.jpg` | هانزو · Hanzo |  |
| ⬜ ناقصة | `heroes/harith-banner.jpg` | حارث · Harith |  |
| ⬜ ناقصة | `heroes/harley-banner.jpg` | هارلي · Harley |  |
| ⬜ ناقصة | `heroes/hayabusa-banner.jpg` | هايابوسا · Hayabusa |  |
| ⬜ ناقصة | `heroes/helcurt-banner.jpg` | هيلكرت · Helcurt |  |
| ⬜ ناقصة | `heroes/hilda-banner.jpg` | هيلدا · Hilda |  |
| ⬜ ناقصة | `heroes/hirara-banner.jpg` | هيرارا · Hirara |  |
| ⬜ ناقصة | `heroes/hylos-banner.jpg` | هايلوس · Hylos |  |
| ⬜ ناقصة | `heroes/irithel-banner.jpg` | إيريثيل · Irithel |  |
| ⬜ ناقصة | `heroes/ixia-banner.jpg` | إكسيا · Ixia |  |
| ⬜ ناقصة | `heroes/jawhead-banner.jpg` | جوهيد · Jawhead |  |
| ⬜ ناقصة | `heroes/johnson-banner.jpg` | جونسون · Johnson |  |
| ⬜ ناقصة | `heroes/joy-banner.jpg` | جوي · Joy |  |
| ⬜ ناقصة | `heroes/julian-banner.jpg` | جوليان · Julian |  |
| ⬜ ناقصة | `heroes/kadita-banner.jpg` | كاديتا · Kadita |  |
| ⬜ ناقصة | `heroes/kaja-banner.jpg` | كاجا · Kaja |  |
| ⬜ ناقصة | `heroes/kalea-banner.jpg` | كاليا · Kalea |  |
| ⬜ ناقصة | `heroes/karina-banner.jpg` | كارينا · Karina |  |
| ⬜ ناقصة | `heroes/karrie-banner.jpg` | كاري · Karrie |  |
| ⬜ ناقصة | `heroes/khaleed-banner.jpg` | خالد · Khaleed |  |
| ⬜ ناقصة | `heroes/khufra-banner.jpg` | خوفرا · Khufra |  |
| ⬜ ناقصة | `heroes/kimmy-banner.jpg` | كيمي · Kimmy |  |
| ⬜ ناقصة | `heroes/lancelot-banner.jpg` | لانسلوت · Lancelot |  |
| ⬜ ناقصة | `heroes/lapu-lapu-banner.jpg` | لابو لابو · Lapu-Lapu |  |
| ⬜ ناقصة | `heroes/leomord-banner.jpg` | ليومورد · Leomord |  |
| ⬜ ناقصة | `heroes/lesley-banner.jpg` | ليسلي · Lesley |  |
| ⬜ ناقصة | `heroes/lolita-banner.jpg` | لوليتا · Lolita |  |
| ⬜ ناقصة | `heroes/lukas-banner.jpg` | لوكاس · Lukas |  |
| ⬜ ناقصة | `heroes/lunox-banner.jpg` | لونوكس · Lunox |  |
| ⬜ ناقصة | `heroes/luo-yi-banner.jpg` | لو يي · Luo Yi |  |
| ⬜ ناقصة | `heroes/lylia-banner.jpg` | ليليا · Lylia |  |
| ⬜ ناقصة | `heroes/marcel-banner.jpg` | مارسيل · Marcel |  |
| ⬜ ناقصة | `heroes/martis-banner.jpg` | مارتيس · Martis |  |
| ⬜ ناقصة | `heroes/masha-banner.jpg` | ماشا · Masha |  |
| ⬜ ناقصة | `heroes/mathilda-banner.jpg` | ماتيلدا · Mathilda |  |
| ⬜ ناقصة | `heroes/melissa-banner.jpg` | ميليسا · Melissa |  |
| ⬜ ناقصة | `heroes/minotaur-banner.jpg` | مينوتور · Minotaur |  |
| ⬜ ناقصة | `heroes/minsitthar-banner.jpg` | مينسيتار · Minsitthar |  |
| ⬜ ناقصة | `heroes/moskov-banner.jpg` | موسكوف · Moskov |  |
| ⬜ ناقصة | `heroes/nana-banner.jpg` | نانا · Nana |  |
| ⬜ ناقصة | `heroes/natalia-banner.jpg` | ناتاليا · Natalia |  |
| ⬜ ناقصة | `heroes/natan-banner.jpg` | ناتان · Natan |  |
| ⬜ ناقصة | `heroes/nolan-banner.jpg` | نولان · Nolan |  |
| ⬜ ناقصة | `heroes/novaria-banner.jpg` | نوفاريا · Novaria |  |
| ⬜ ناقصة | `heroes/obsidia-banner.jpg` | أوبسيديا · Obsidia |  |
| ⬜ ناقصة | `heroes/odette-banner.jpg` | أوديت · Odette |  |
| ⬜ ناقصة | `heroes/paquito-banner.jpg` | باكيتو · Paquito |  |
| ⬜ ناقصة | `heroes/pharsa-banner.jpg` | فارسا · Pharsa |  |
| ⬜ ناقصة | `heroes/phoveus-banner.jpg` | فوفيوس · Phoveus |  |
| ⬜ ناقصة | `heroes/popol-and-kupa-banner.jpg` | بوبول وكوبا · Popol and Kupa |  |
| ⬜ ناقصة | `heroes/roger-banner.jpg` | روجر · Roger |  |
| ⬜ ناقصة | `heroes/ruby-banner.jpg` | روبي · Ruby |  |
| ⬜ ناقصة | `heroes/selena-banner.jpg` | سيلينا · Selena |  |
| ⬜ ناقصة | `heroes/silvanna-banner.jpg` | سيلفانا · Silvanna |  |
| ⬜ ناقصة | `heroes/sora-banner.jpg` | سورا · Sora |  |
| ⬜ ناقصة | `heroes/sun-banner.jpg` | صن · Sun |  |
| ⬜ ناقصة | `heroes/suyou-banner.jpg` | سويو · Suyou |  |
| ⬜ ناقصة | `heroes/terizla-banner.jpg` | تيريزلا · Terizla |  |
| ⬜ ناقصة | `heroes/thamuz-banner.jpg` | ثاموز · Thamuz |  |
| ⬜ ناقصة | `heroes/uranus-banner.jpg` | أورانوس · Uranus |  |
| ⬜ ناقصة | `heroes/vale-banner.jpg` | ڤيل · Vale |  |
| ⬜ ناقصة | `heroes/valentina-banner.jpg` | فالنتينا · Valentina |  |
| ⬜ ناقصة | `heroes/valir-banner.jpg` | فالير · Valir |  |
| ⬜ ناقصة | `heroes/vexana-banner.jpg` | فيكسانا · Vexana |  |
| ⬜ ناقصة | `heroes/wanwan-banner.jpg` | وانوان · Wanwan |  |
| ⬜ ناقصة | `heroes/x-borg-banner.jpg` | إكس بورج · X.Borg |  |
| ⬜ ناقصة | `heroes/xavier-banner.jpg` | زافيير · Xavier |  |
| ⬜ ناقصة | `heroes/yi-sun-shin-banner.jpg` | يي سون شين · Yi Sun-shin |  |
| ⬜ ناقصة | `heroes/yin-banner.jpg` | يين · Yin |  |
| ⬜ ناقصة | `heroes/yu-zhong-banner.jpg` | يو تشونج · Yu Zhong |  |
| ⬜ ناقصة | `heroes/yve-banner.jpg` | إيف · Yve |  |
| ⬜ ناقصة | `heroes/zetian-banner.jpg` | زيتيان · Zetian |  |
| ⬜ ناقصة | `heroes/zhask-banner.jpg` | زاسك · Zhask |  |
| ⬜ ناقصة | `heroes/zhuxin-banner.jpg` | تشوشين · Zhuxin |  |
| ⬜ ناقصة | `heroes/zilong-banner.jpg` | زيلونج · Zilong |  |
| ⬜ ناقصة | `heroes/dori-banner.jpg` | دوري · Dori |  |

### أيقونات المعدات — Item icons

- **المسار:** `apps/mobile/assets/images/items/{id}.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** دليل المعدات، البيلدات، صانع البيلد، الكاونترات
- **ملاحظات:** بتتعرض جوه دايرة متوهجة، فخلي الأيقونة في النص بهامش بسيط.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| 🎮 من حزمة اللعبة | `items/dagger.png` | الخنجر · Dagger | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/legion-sword.png` | سيف الفيلق · Legion Sword | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/book-of-sages.png` | كتاب الحكماء · Book of Sages | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/power-crystal.png` | بلورة القوة · Power Crystal | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/vitality-crystal.png` | بلورة الحيوية · Vitality Crystal | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/leather-jerkin.png` | السترة الجلدية · Leather Jerkin | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/magic-resist-cloak.png` | عباءة مقاومة السحر · Magic Resist Cloak | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/boots.png` | الحذاء · Boots | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/blade-of-despair.png` | Blade of Despair — نصل اليأس | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/berserkers-fury.png` | Berserker's Fury — غضب المحارب | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/windtalker.png` | Windtalker — متحدث الرياح | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/sea-halberd.png` | Sea Halberd — رمح البحر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/endless-battle.png` | Endless Battle — المعركة اللانهائية | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/malefic-roar.png` | Malefic Roar — الزئير الخبيث | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/holy-crystal.png` | Holy Crystal — البلورة المقدسة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/lightning-truncheon.png` | Lightning Truncheon — هراوة البرق | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/genius-wand.png` | Genius Wand — عصا العبقري | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/enchanted-talisman.png` | Enchanted Talisman — التعويذة المسحورة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/dominance-ice.png` | Dominance Ice — جليد الهيمنة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/antique-cuirass.png` | Antique Cuirass — الدرع العتيق | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/athenas-shield.png` | Athena's Shield — درع أثينا | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/immortality.png` | Immortality — الخلود | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/oracle.png` | Oracle — العرّافة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/swift-boots.png` | Swift Boots — الحذاء السريع | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/tough-boots.png` | Tough Boots — الحذاء المتين | تقدر تستبدلها بصورة منك في نفس المسار |
| ✅ موجودة | `items/magic-shoes.png` | Magic Shoes — الحذاء السحري | 512×512 |
| 🎮 من حزمة اللعبة | `items/ice-retribution.png` | Ice Retribution — ريتريبيوشن الجليد | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/conceal.png` | Conceal — بركة التخفي (رومر) · Conceal (Roaming) | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/allow-throw.png` | Allow Throw — رمية الأمان | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/arcane-boots.png` | Arcane Boots — الحذاء السحري الغامض | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/ares-belt.png` | Ares Belt — حزام آريس | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/azure-blade.png` | Azure Blade — النصل اللازوردي | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/black-ice-shield.png` | Black Ice Shield — درع الجليد الأسود | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/blade-armor.png` | Blade Armor — درع النصال | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/blade-of-the-heptaseas.png` | Blade of the Heptaseas — نصل البحار السبعة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/blood-wings.png` | Blood Wings — أجنحة الدم | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/bloody-retribution.png` | Bloody Retribution — ريتريبيوشن الدم | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/broken-heart.png` | Broken Heart — القلب المكسور | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/brute-force-breastplate.png` | Brute Force Breastplate — درع القوة الغاشمة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/chastise-pauldron.png` | Chastise Pauldron — كتّافة العقاب | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/clock-of-destiny.png` | Clock of Destiny — ساعة القدر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/concentrated-energy.png` | Concentrated Energy — الطاقة المركّزة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/corrosion-scythe.png` | Corrosion Scythe — منجل التآكل | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/cursed-helmet.png` | Cursed Helmet — الخوذة الملعونة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/demon-boots.png` | Demon Boots — حذاء الشيطان | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/demon-hunter-sword.png` | Demon Hunter Sword — سيف صياد الشياطين | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/dire-hit.png` | Dire Hit — الضربة القاضية | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/divine-glaive.png` | Divine Glaive — الرمح الإلهي | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/dreadnaught-armor.png` | Dreadnaught Armor — درع المدرّعة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/elegant-gem.png` | Elegant Gem — الجوهرة الأنيقة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/encourage.png` | Encourage — التشجيع (رومر) | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/exotic-veil.png` | Exotic Veil — الحجاب الغريب | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/expert-gloves.png` | Expert Gloves — قفازات الخبير | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/favor.png` | Favor — الفضل (رومر) | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/feather-of-heaven.png` | Feather of Heaven — ريشة السماء | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/flame-retribution.png` | Flame Retribution — ريتريبيوشن اللهب | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/flask-of-the-oasis.png` | Flask of the Oasis — قارورة الواحة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/fleeting-time.png` | Fleeting Time — الوقت العابر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/flower-of-hope.png` | Flower of Hope — زهرة الأمل | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/fury-hammer.png` | Fury Hammer — مطرقة الغضب | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/glowing-wand.png` | Glowing Wand — العصا المتوهجة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/golden-staff.png` | Golden Staff — العصا الذهبية | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/great-dragon-spear.png` | Great Dragon Spear — رمح التنين العظيم | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/guardian-helmet.png` | Guardian Helmet — خوذة الحارس | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/haass-claws.png` | Haas's Claws — مخالب هاس | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/healing-necklace.png` | Healing Necklace — قلادة الشفاء | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/heros-ring.png` | Hero's Ring — خاتم البطل | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/hunter-strike.png` | Hunter Strike — ضربة الصياد | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/ice-queen-wand.png` | Ice Queen Wand — عصا ملكة الجليد | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/iron-hunting-bow.png` | Iron Hunting Bow — قوس الصيد الحديدي | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/javelin.png` | Javelin — الرمح الخفيف | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/knife.png` | Knife — السكين | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/lantern-of-hope.png` | Lantern of Hope — فانوس الأمل | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/magic-blade.png` | Magic Blade — النصل السحري | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/magic-necklace.png` | Magic Necklace — القلادة السحرية | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/magic-potion.png` | Magic Potion — جرعة السحر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/magic-wand.png` | Magic Wand — العصا السحرية | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/malefic-gun.png` | Malefic Gun — المسدس الشرير | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/molten-essence.png` | Molten Essence — الجوهر المنصهر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/mystery-codex.png` | Mystery Codex — مخطوطة الغموض | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/mystic-container.png` | Mystic Container — الوعاء الغامض | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/ogre-tomahawk.png` | Ogre Tomahawk — فأس الغول | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/power-potion.png` | Power Potion — جرعة القوة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/queens-wings.png` | Queen's Wings — أجنحة الملكة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/radiant-armor.png` | Radiant Armor — الدرع المشع | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/rapid-boots.png` | Rapid Boots — الحذاء السريع جداً | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/regular-spear.png` | Regular Spear — الرمح العادي | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/rock-potion.png` | Rock Potion — جرعة الصخر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/rogue-meteor.png` | Rogue Meteor — النيزك الشارد | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/rose-gold-meteor.png` | Rose Gold Meteor — نيزك الذهب الوردي | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/silence-robe.png` | Silence Robe — رداء الصمت | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/sky-piercer.png` | Sky Piercer — خارق السماء | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/starlium-scythe.png` | Starlium Scythe — منجل الستارليوم | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/steel-legplates.png` | Steel Legplates — واقيات الأرجل الفولاذية | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/swift-crossbow.png` | Swift Crossbow — القوس السريع | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/throw-forbidden.png` | Throw Forbidden — الرمية المحرّمة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/thunder-belt.png` | Thunder Belt — حزام الرعد | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/tome-of-evil.png` | Tome of Evil — كتاب الشر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/vampire-mallet.png` | Vampire Mallet — مطرقة مصاص الدماء | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/war-axe.png` | War Axe — فأس الحرب | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/warrior-boots.png` | Warrior Boots — حذاء المحارب | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/wind-of-nature.png` | Wind of Nature — رياح الطبيعة | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/winter-crown.png` | Winter Crown — تاج الشتاء | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `items/wishing-lantern.png` | Wishing Lantern — فانوس الأمنيات | تقدر تستبدلها بصورة منك في نفس المسار |

### أيقونات الإمبلم — Emblem icons

- **المسار:** `apps/mobile/assets/images/emblems/{id}.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** صفحة الإمبلمات، العرض السريع، دليل اللاينات
- **ملاحظات:** بتتعرض جوه دايرة.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| 🎮 من حزمة اللعبة | `emblems/tank-emblem.png` | إمبلم التانك · Tank Emblem | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `emblems/fighter-emblem.png` | إمبلم الفايتر · Fighter Emblem | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `emblems/assassin-emblem.png` | إمبلم الأساسن · Assassin Emblem | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `emblems/mage-emblem.png` | إمبلم الميدج · Mage Emblem | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `emblems/marksman-emblem.png` | إمبلم الماركسمان · Marksman Emblem | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `emblems/support-emblem.png` | إمبلم السابورت · Support Emblem | تقدر تستبدلها بصورة منك في نفس المسار |

### أيقونات سبلز المعركة — Battle spell icons

- **المسار:** `apps/mobile/assets/images/spells/{id}.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** صفحة السبلز، العرض السريع، دليل اللاينات
- **ملاحظات:** بتتعرض جوه دايرة.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| 🎮 من حزمة اللعبة | `spells/flicker.png` | Flicker — فليكر | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/retribution.png` | Retribution — ريتريبيوشن | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/execute.png` | Execute — إكسكيوت | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/purify.png` | Purify — بيوريفاي | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/sprint.png` | Sprint — سبرينت | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/vengeance.png` | Vengeance — فينجنس | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/aegis.png` | Aegis — إيجيس | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/petrify.png` | Petrify — بيتريفاي | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/flameshot.png` | Flameshot — فليم شوت | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/inspire.png` | Inspire — إنسباير | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/arrival.png` | Arrival — الوصول | تقدر تستبدلها بصورة منك في نفس المسار |
| 🎮 من حزمة اللعبة | `spells/revitalize.png` | Revitalize — الإنعاش | تقدر تستبدلها بصورة منك في نفس المسار |

### إطارات الأفاتار (Borders) — Avatar borders

- **المسار:** `apps/mobile/assets/images/borders/{id}.png`
- **المقاس:** 1024×1024 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** متجر الستايل، كارت اللاعب في البروفايل
- **ملاحظات:** PNG شفاف. الدايرة الفاضية في النص قطرها حوالي 70% من عرض الصورة (الأفاتار بيظهر منها).
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ✅ موجودة | `borders/mythic-gold.png` | ذهبي أسطوري · Mythic Gold | 1024×1024 |
| ✅ موجودة | `borders/cyber-purple.png` | بنفسجي سايبر · Cyber Purple | 1024×1024 |
| ✅ موجودة | `borders/crimson-flame.png` | لهب قرمزي · Crimson Flame | 1024×1024 |
| ✅ موجودة | `borders/emerald-void.png` | فراغ زمردي · Emerald Void | 1024×1024 |
| ✅ موجودة | `borders/polished-steel.png` | فولاذ لامع · Polished Steel | 1024×1024 |
| ⬜ ناقصة | `borders/frame-common.png` | إطار الفولاذ · Steel Frame |  |
| ⬜ ناقصة | `borders/frame-rare.png` | إطار الجليد · Ice Frame |  |
| ⬜ ناقصة | `borders/frame-epic.png` | إطار الأرجوان · Violet Frame |  |
| ⬜ ناقصة | `borders/frame-legendary.png` | إطار الغروب · Sunset Frame |  |
| ⬜ ناقصة | `borders/frame-mythic.png` | إطار الياقوت · Ruby Frame |  |
| ⬜ ناقصة | `borders/frame-sssr.png` | إطار الذهب الملكي · Royal Gold Frame |  |
| ⬜ ناقصة | `borders/wave1-border-pharaoh.png` | فرعوني أسطوري · Pharaoh Scarab |  |
| ⬜ ناقصة | `borders/wave1-border-cyber.png` | نيون سايبر · Cyber Glitch |  |
| ⬜ ناقصة | `borders/wave1-border-frost.png` | بلورات الجليد · Frosted Ice |  |
| ⬜ ناقصة | `borders/wave1-border-dragon.png` | لهيب التنين · Dragon Flame |  |
| ⬜ ناقصة | `borders/wave1-border-sssr.png` | التاج الملكي SSSR · Supreme SSSR |  |
| ⬜ ناقصة | `borders/wave2-border-valkyrie.png` | أجنحة الفالكيري الذهبية · Angelic Valkyrie |  |
| ⬜ ناقصة | `borders/wave2-border-pirate.png` | قرصان الزمرد الملعون · Cursed Emerald |  |
| ⬜ ناقصة | `borders/wave2-border-sakura.png` | ساكورا والكاتانا · Sakura Katana |  |
| ⬜ ناقصة | `borders/wave2-border-mecha.png` | ميكا الدوائر الكهربائية · Mecha Circuit |  |
| ⬜ ناقصة | `borders/wave2-border-void.png` | الثقب الأسود SSSR · Void SSSR |  |
| ⬜ ناقصة | `borders/border-haneen.png` | إطار حنين الملكي · Haneen |  |
| ⬜ ناقصة | `borders/border-queen-of-ice.png` | ملكة الجليد · Queen of Ice |  |
| ⬜ ناقصة | `borders/border-admin.png` | إطار الأدمن · ADMIN |  |

### ثيمات البروفايل — Profile themes

- **المسار:** `apps/mobile/assets/images/themes/{id}.jpg`
- **المقاس:** 1920×1080 — **النسبة:** 16:9
- **بتظهر في:** خلفية كارت اللاعب، كروت الثيمات في المتجر
- **ملاحظات:** خلفية داكنة من غير نص، والتفاصيل المهمة في النص (الأطراف بتتقص).
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ✅ موجودة | `themes/obsidian-royal.jpg` | أوبسيديان ملكي · Obsidian Royal | 1920×1080 |
| ✅ موجودة | `themes/purple-storm.jpg` | عاصفة بنفسجي · Purple Storm | 1920×1080 |
| ✅ موجودة | `themes/golden-throne.jpg` | عرش الذهب · Golden Throne | 1920×1080 |
| ✅ موجودة | `themes/crimson-arena.jpg` | حلبة قرمزية · Crimson Arena | 1920×1080 |
| ✅ موجودة | `themes/emerald-jungle.jpg` | أدغال الزمرد · Emerald Jungle | 1920×1080 |

### بانرات البروفايل — Profile banners

- **المسار:** `apps/mobile/assets/images/profile-banners/{id}.jpg`
- **المقاس:** 1600×400 — **النسبة:** 4:1
- **بتظهر في:** الشريط اللي فوق كارت اللاعب، كروت البانرات في المتجر
- **ملاحظات:** شريط عريض. سيب النص الشمال أهدى شوية علشان الأفاتار بيقعد قريب منه.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ✅ موجودة | `profile-banners/galaxy-stars.jpg` | نجوم المجرة · Galaxy Stars | 1600×400 |
| ✅ موجودة | `profile-banners/golden-dawn.jpg` | شروق الذهب · Golden Dawn | 1600×400 |
| ⬜ ناقصة | `profile-banners/cover-common.jpg` | ليل هادي · Quiet Night |  |
| ⬜ ناقصة | `profile-banners/cover-rare.jpg` | شفق الشمال · Northern Lights |  |
| ⬜ ناقصة | `profile-banners/cover-epic.jpg` | دوامة المجرة · Galaxy Swirl |  |
| ⬜ ناقصة | `profile-banners/cover-legendary.jpg` | مطر الشرر · Spark Rain |  |
| ⬜ ناقصة | `profile-banners/cover-mythic.jpg` | فوهة البركان · Volcano Mouth |  |
| ⬜ ناقصة | `profile-banners/cover-sssr.jpg` | مجرة الذهب · Golden Galaxy |  |

### الشارات (Badges) — Badges

- **المسار:** `apps/mobile/assets/images/badges/{id}.png`
- **المقاس:** 256×256 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** كارت اللاعب، كروت الشارات في المتجر
- **ملاحظات:** PNG شفاف، شكل واضح حتى لو اتعرض 30px.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ✅ موجودة | `badges/meta-analyst.png` | محلل الميتا · Meta Analyst | 256×256 |
| ✅ موجودة | `badges/counter-master.png` | بطل الكاونتر · Counter Master | 256×256 |
| ✅ موجودة | `badges/founder.png` | مؤسس · Founder | 256×256 |
| ⬜ ناقصة | `badges/wave1-badge-ankh.png` | عنخ الفرعون · Pharaoh Ankh |  |
| ⬜ ناقصة | `badges/wave1-badge-katana.png` | كاتانا النيون · Neon Katana |  |
| ⬜ ناقصة | `badges/wave1-badge-ice.png` | نجمة الجليد · Ice Star |  |
| ⬜ ناقصة | `badges/wave1-badge-dragon.png` | جمجمة التنين · Dragon Skull |  |
| ⬜ ناقصة | `badges/wave1-badge-crown.png` | التاج المجنح SSSR · Golden Crown SSSR |  |
| ⬜ ناقصة | `badges/wave2-badge-shield.png` | درع الفالكيري · Valkyrie Shield |  |
| ⬜ ناقصة | `badges/wave2-badge-skull.png` | جمجمة القرصان الملعون · Cursed Skull |  |
| ⬜ ناقصة | `badges/wave2-badge-fox.png` | قناع الثعلب ساكورا · Sakura Fox Mask |  |
| ⬜ ناقصة | `badges/wave2-badge-core.png` | قلب الميكا الكهربائي · Mecha Core |  |
| ⬜ ناقصة | `badges/wave2-badge-voidcrown.png` | تاج الفراغ الملكي SSSR · Void Crown SSSR |  |

### صور العروض (المتاجر الشريكة) — Partner offer art

- **المسار:** `apps/mobile/assets/images/offers/{id}.jpg`
- **المقاس:** 800×800 — **النسبة:** 1:1
- **بتظهر في:** كروت العروض في المتاجر وصفحة العرض
- **ملاحظات:** للعروض الحقيقية بعد التعاقد. العروض الحالية تجريبية (Sample) فالصور اختيارية.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ✅ موجودة | `offers/sample-offer-diamonds.jpg` | خصم 10% على شحن الدايموند · 10% off diamond top-ups | 800×800 |
| ✅ موجودة | `offers/sample-offer-triggers.jpg` | باكدج تريجرز للموبايل · Shoulder triggers bundle | 800×800 |
| ✅ موجودة | `offers/sample-offer-cooler.jpg` | مروحة تبريد موبايل + كابل هدية · Phone cooler + free cable | 800×800 |
| ✅ موجودة | `offers/sample-offer-cafe.jpg` | ساعتين بسعر ساعة · 2 hours for the price of 1 | 800×800 |
| ✅ موجودة | `offers/sample-offer-cup.jpg` | اشتراك بطولة 5v5 آخر الأسبوع · Weekend 5v5 cup entry | 800×800 |

### لوجوهات المتاجر الشريكة — Partner logos

- **المسار:** `apps/mobile/assets/images/partners/{id}-logo.png`
- **المقاس:** 512×512 — **النسبة:** 1:1 — **خلفية شفافة (PNG)**
- **بتظهر في:** قسم "عن الشريك" في صفحة العرض
- **ملاحظات:** لوجو الشريك بإذنه بس. الشركاء الحاليين تجريبيين (Sample) فاللوجوهات اختيارية.
- **لحد ما الصورة تتنسخ:** Fallback داكن أنيق بنفس شكل المكان

| الحالة | المسار | الاسم | ملاحظات |
| --- | --- | --- | --- |
| ✅ موجودة | `partners/sample-arena-hub-logo.png` | أرينا هَب (تجريبي) · Arena Hub (Sample) | 512×512 |
| ✅ موجودة | `partners/sample-pixel-corner-logo.png` | بيكسل كورنر (تجريبي) · Pixel Corner (Sample) | 512×512 |
| ✅ موجودة | `partners/sample-nile-cafe-logo.png` | كافيه النيل للجيمنج (تجريبي) · Nile Gaming Café (Sample) | 512×512 |
