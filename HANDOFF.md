# MOBA PRO — ملف التسليم (Handoff)

> اقرا الملف ده الأول لو نقلت المشروع لجهاز تاني، أو لأي AI تاني (Claude / Gemini / غيرهم).
> فيه المشروع إيه، وفين كل حاجة، وإزاي تكمّل. اتحدّث **2026-12-26**.
> **AI reading this:** read `CLAUDE.md` (rules + owner decisions), `ROADMAP.md` (plan, `[ ]` = not done), `PROGRESS.md` (history) after this file. Reply to the owner in Egyptian Arabic (masculine).

> **أحدث حالة وتكملة الشغل: `STATUS.md` (2026-12-26).** اللي مستني موافقة المالك: `docs/release/1.3-approvals.md`. لو فيه اختلاف مع الملف ده، `STATUS.md` هو الأحدث.

---

## 1. المشروع إيه

- **MOBA PRO** — تطبيق مساعد مستقل للعبة Mobile Legends: Bang Bang (مش تبع Moonton).
- السوق: مصر الأول، عربي (RTL) + إنجليزي.
- الريبو: `github.com/abouelelav1/abouelela-map` — النسخة على جهاز المالك: `D:\APP`.

| الجزء | المكان | التقنية |
| --- | --- | --- |
| تطبيق الموبايل (أندرويد) | `apps/mobile` | Expo SDK 58، React Native 0.88، Expo Router، TanStack Query، expo-sqlite |
| لوحة الأدمن | `apps/admin` | Next.js 16 (App Router + Server Actions)، Tailwind |
| الكود المشترك + الداتا | `packages/shared` | أنواع TypeScript، Zod، الـ seed (`seed/mlbb-seed.json`، dataVersion 6) |
| قاعدة البيانات | `supabase` | PostgreSQL migrations (001–065 حية، و066–067 مستنيين الموافقة)، RLS على كل جدول، اختبارات PGlite |

---

## 2. الحسابات والخدمات (أماكنها — من غير أي مفاتيح)

| الخدمة | التفاصيل |
| --- | --- |
| Supabase | المشروع `uerqdkomfleopohkzceb` — الداشبورد: `https://supabase.com/dashboard/project/uerqdkomfleopohkzceb` |
| Expo / EAS | المشروع `laden1/moba-pro`، runtime = نسخة التطبيق (1.2.0 على `main`، و1.3.0 مستنية)، قنوات `development` / `preview` / `production` |
| GitHub Actions | `.github/workflows/ci.yml`: فحص (typecheck + tests + DB tests) على كل push/PR، وعلى `main` بينشر تحديث OTA لقناة `preview` |
| Vercel (لوحة الأدمن) | `https://abouelela-map.vercel.app` — Root Directory = `apps/admin` |

**المفاتيح:** مش متسجلة في الريبو ولا هنا. أماكنها:
- `apps/admin/.env.local` و `apps/mobile/.env` على جهازك (المفتاح العام URL + anon بس).
- مفتاح `SUPABASE_SERVICE_ROLE_KEY` يتحط بس وقت تشغيل سكريبتات الرفع على جهازك، **ممنوع** يتحط في التطبيق أو في Vercel أو في الريبو.
- على Vercel: `NEXT_PUBLIC_SUPABASE_URL` و `NEXT_PUBLIC_SUPABASE_ANON_KEY` بس.

---

## 3. قرارات المالك (ثابتة)

- الاسم **MOBA PRO** (`com.mobapro.app`، `mobapro://`).
- الدفع الحقيقي **Google Play Billing بس** — مفيش فوري/فودافون كاش/إنستاباي.
- **الكوينز بتتكسب بس** (مهام، بطولات، إنجازات) — مبتتباعش ولا تتحول ولا تتصرف فلوس.
- كل عنصر ليه سعر واحد: كوينز **أو** Google Play.
- البطولات **مجانية**، والجوايز من الرعاة.
- **Gemini** مسؤول عن الشكل (الثيم والمكونات والأيقونات)، و**Claude** عن الباقي. لكن لما المالك يطلب شكل من Claude بنفسه، Claude يعمله.
- ممنوع داتا مزيفة: مفيش نسب فوز وهمية، ولا LIVE وهمي، ولا أرقام مشاهدين.
- داتا mobilelegends.com الرسمية: المالك وافق على سحبها رغم مخاطر الحقوق.
- صور اللعبة: الأيقونات جوه التطبيق WebP، والسبلاش والسكينز **مش جوه الـ APK** (على Supabase Storage).
- أرقام اللاعبين بتبدأ من **#1**.
- **البطولة الكبرى:** 5v5 + احتياطيين اتنين، مجموعات BO3 (الفوز = نقطة) ثم أدوار إقصائية، والأدمن هو اللي بيتحكم. الـ 1v1 مؤجل.
- باك أب Google Drive اليومي في **آخر الخطة خالص**.

---

## 4. اللي اتعمل (ملخص)

التفاصيل الكاملة في `PROGRESS.md`. الملخص:

- **معلومات اللعبة أوفلاين:**
  - 134 بطل (منهم Dori)، و541 مهارة مترجمة، و104 آيتم.
  - إمبليمات، سبلز، كاونترز، بيلدز.
  - SQLite بنسخ متزامنة، وبحث، ومقارنة، ومساعد الدرافت.
- **الحسابات:**
  - تسجيل بكود على الإيميل، ووضع ضيف، وبروفايل بصورة شخصية.
  - مستوى وXP، ورقم لاعب من #1.
  - توثيق الحساب مرة واحدة بـ 3 صور (علامة زرقا)، وتجديده كل سيزون (علامة خضرا).
- **التنافسي:**
  - بطولات (فلاتر وتابات وجدول ومقاعد).
  - إقصاء مباشر، وتسجيل حضور، وغياب تلقائي، وطلب تأجيل، وحكام.
  - **البطولة الكبرى** (مجموعات + ترتيب + بلاي أوف).
  - فرق، وLFG، ومهام XP.
- **الرئيسية:**
  - عرض META S+.
  - منصة أفضل 3 لاعبين.
  - كاروسيل البطولات.
  - تاب بار زجاجي.
- **صفحة البطل (حسب الموكاب):**
  - بانر HD، و6 تابات، وسكينز.
  - إحصائيات رسمية لكل رانك ولكل فترة.
  - تعديلات الباتش، والكاونترز الرسمية.
- **الداتا الرسمية (migrations 030–033):**
  - مزامنة كل 3 ساعات من API موقع mobilelegends.com.
  - تفاصيل الباتش بتتلصق من لوحة الأدمن (صفحة `/official`)، لأن صفحة المقال بترفض طلبات السيرفر.
  - **باتش 2.2.38 متضاف:** 40 بطل (27 بف، 7 نيرف، 6 تعديل).
- **الأدمن:**
  - إدارة الأبطال والمهارات والآيتمز والكاونترز والبيلدز.
  - البطولات، والمجموعات، والبلاي أوف، والجدولة.
  - الحكام، والتوثيق، والدعم، والإشعارات، والداتا الرسمية، وسجل التعديلات.

- **اللي اتضاف بعد 2026-12-21:**
  - **المجتمع:** منشورات بمراجعة، شروحات يوتيوب، لايفات، بلاغات.
  - **ساحة الألعاب والأكاديمية والمدرب الذكي:** ألعاب وكوينز، دروس، مواقف على خريطة، واختبار لكل بطل. الدرجات والجوايز على السيرفر.
  - **الشخصية والستايل:** قطع وسكنات وبوردرات متحركة وشارات، وهدايا من الأدمن.
  - **تحليل الماتشات:** لينك يوتيوب ← Edge Function `match-analysis` ← جيمناي ← مراجعة الأدمن ← دروس للاعيبة (`get_match_lessons`). الكود: `supabase/functions/match-analysis/` و`apps/admin/src/features/matches/`.
  - **أفكار اللاعيبة:** نافذة في الرئيسية بتتبعت كتذاكر دعم (`features/support/IdeaWindow.tsx`).
  - **اللايف وتحدي اللايف (1.3.0):** `app/live/[id].tsx`، `components/video/`، `features/community/LiveChallengeCard.tsx`، وصفحة `/challenges` في الأدمن.

### حالة القاعدة الحية
- الـ migrations من **001 لحد 065** متطبقة على Supabase، ومتسجلة في `supabase_migrations.schema_migrations`.
- مهام pg_cron الشغالة:

| المهمة | التوقيت |
| --- | --- |
| official-sync-enqueue | `7 */3 * * *` |
| official-sync-ingest | كل 5 دقايق |
| process-no-shows | كل 5 دقايق |
| daily-snapshot | `10 2 * * *` (UTC) |
| analytics-purge | — |
| tournament-reminders | — |
| deliver-pushes | كل دقيقة |
| match-analysis | كل دقيقة (طابور تحليل الماتشات) |
| ops-check | `17 * * * *` |

---

## 5. إزاي تشتغل على جهازك

```powershell
cd D:\APP
git pull                      # دايمًا الأول — هات آخر نسخة
npm install
npm run dev -w apps/admin     # لوحة الأدمن على http://localhost:3100
npm run mobile                # التطبيق (Expo)
```

سكريبتات مهمة (بتشتغل على جهازك بمفتاح service role في `.env.local`):

| الأمر | بيعمل إيه |
| --- | --- |
| `node scripts/upload-hero-skins.mjs` | يرفع 1213 سكين من `raw-mlbb-assets` (والناقص بينزله)، وعنده `--cards` و `--force` |
| `node scripts/upload-hero-banners.mjs` | يرفع بانرات الأبطال HD |
| `npx tsx scripts/process-game-assets.ts` | يحوّل أيقونات اللعبة لـ WebP جوه التطبيق |
| `npm run validate-seed` | يتأكد إن داتا الـ seed سليمة |
| `npm run coach:new-map -- <id>` / `coach:new-question -- <hero>` / `coach:sql` | موقف خريطة جديد، سؤال جديد، ونسخة الدرجات للسيرفر (تتحط في migration) |
| `npm run mastery:new -- <hero>` | يطبع خطة احتراف فاضية لبطل جديد تتملى في `hero-mastery.json` |

الفحوصات اللي CI بيشغلها:
```bash
npm run validate-seed && npm run typecheck
npm --workspace @abouelela/mobile run test
npm --workspace @abouelela/admin run test
npm run test:db
```

### طريقة الشغل المتفق عليها (للـ AI)
1. فرع جديد `claude/<اسم>`، وبعدين push، وبعدين PR.
2. استنى CI يبقى أخضر، وبعدين merge (squash) على `main`.
3. CI بينشر OTA تلقائي. **ممنوع** تعمل `eas update` من جهاز المالك.
4. أي migration جديدة تتطبق على القاعدة الحية من SQL Editor، وتتسجل في `schema_migrations`.
5. حدّث `ROADMAP.md` (`[x]`) و`PROGRESS.md`.
6. ممنوع تمسح فروع أو تعمل force-push من غير موافقة المالك.

---

## 6. اللي فاضل (قايمة 2026-12-21، والأحدث في `STATUS.md`)

- **دلوقتي:**
  - ضبط مفاتيح Vercel ونشر لوحة الأدمن (شوف القسم 7).
  - تشغيل رفع السكينز من جهاز المالك.
- **المرحلة 3 (التنافسي):**
  - 3.0 تقسيم الشاشات الكبيرة.
  - 3.3 سجل النتايج والتوثيق.
  - 3.4 Realtime + إقصاء مزدوج.
  - 3.5 الرعاة والجوايز.
  - 3.6 الاسكريمز والبث.
  - 3.7 داشبورد المنظمين.
  - 3.8 بيتا مقفولة.
- **المرحلة 1:**
  - 1.2 الإشعارات + اختبار OTA.
  - 1.3 Sentry.
  - 1.6 الباك أب: النسخة اليومية جوه القاعدة شغالة (037). ناقص نسخة مشفرة بره Supabase + تنبيهات الأعطال.
    - النسخ الموجودة: `select * from backup.list;`
    - نسخة يدوي قبل أي تغيير كبير: `select backup.take_snapshot('before X');`
    - رجوع الصفوف الممسوحة: `select backup.restore_rows(<id>, 'public.<table>');` (الجدول الأب قبل الابن)
    - رجوع التعديلات الغلط كمان: `select backup.restore_rows(<id>, 'public.<table>', 'overwrite');`
- **المراحل 4–6:**
  - خط داتا اللعبة.
  - تطوير الدرافت + AI.
  - المجتمع (حظر/بلاغ، أصحاب، بوستات، سمعة).
- **مؤجل:**
  - بطولات 1v1.
  - ترجمة القصص (lore) للعربي.
  - أيقونة Dori.
  - Google Play Billing الحقيقي: الـ Edge Function `verify-google-play-receipt` بترجع 501 لحد ما يتعمل.

القايمة الكاملة بالتفاصيل في `ROADMAP.md`.

---

## 7. لوحة الأدمن على Vercel

- اللينك: **https://abouelela-map.vercel.app**
- الإعدادات المطلوبة في Vercel ← Project ← Settings:
  - **Root Directory:** `apps/admin`. الـ Framework هيتعرف لوحده Next.js، وVercel بيعمل install من جذر الريبو عشان الـ workspaces.
  - **Environment Variables** (للـ Production والـ Preview):
    - `NEXT_PUBLIC_SUPABASE_URL` = `https://uerqdkomfleopohkzceb.supabase.co`
    - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = المفتاح العام من Supabase ← Project Settings ← API، أو من `apps/admin/.env.local`
  - بعد إضافة المفاتيح لازم **Redeploy**، لأن مفاتيح `NEXT_PUBLIC_*` بتتقري وقت البناء.
- الدخول بإيميل وباسورد حساب أدمن (صف في جدول `admin_roles` بدور `super_admin` أو `content_editor`). مفيش service role على Vercel، وكل حاجة ماشية بـ RLS.
- أي push على `main` بيعمل نشر جديد للوحة لوحده.
