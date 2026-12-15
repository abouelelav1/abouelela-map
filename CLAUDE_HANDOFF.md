# CLAUDE_HANDOFF — MOBA PRO · Engineering Phase A (Eng 1 + Eng 3)

> مرحلة: المهندس 1 (Backend & Database) + المهندس 3 (Auth / Verification / Admin Ops)
> تاريخ: 2026-12-15 · فرع: `main`

## Commit Hash والملفات المعدّلة/الجديدة

| Commit | الوصف |
| --- | --- |
| `e856ebf` | 010 بطولات/فرق/LFG/مهام/دعم + 011 سدّ ثغرة الموافقة الذاتية + 012 الـ Storage buckets الخاصة + اختبارات DB |
| `8b8b9b5` | رفع سكرين شوت التوثيق من الموبايل + Forgot/Reset Password |
| `e8b4546` | صفحة مراجعة التوثيق في الأدمن `/verifications` + 013 دعم بيانات `reference` في قاعدة البيانات |
| (commit التوثيق الحالي) | `MOBA_PRO_ROADMAP.md` + `PROGRESS.md` + `CLAUDE_HANDOFF.md` |

**ملفات جديدة (A):**
- `supabase/migrations/010_tournaments_teams_lfg.sql`
- `supabase/migrations/011_verification_payments_hardening.sql`
- `supabase/migrations/012_private_storage_buckets.sql`
- `supabase/migrations/013_reference_game_facts.sql`
- `apps/admin/src/app/(dashboard)/verifications/page.tsx`
- `apps/admin/src/features/verifications/actions.ts`
- `apps/admin/src/features/verifications/repository.ts`
- `apps/admin/src/features/verifications/domain/verifications.ts`
- `apps/admin/src/features/verifications/domain/verifications.test.ts`
- `apps/mobile/src/app/auth/forgot.tsx`
- `apps/mobile/src/app/auth/reset.tsx`
- `apps/mobile/src/domain/account/recovery.ts`
- `apps/mobile/src/domain/account/__tests__/recovery.test.ts`
- `apps/mobile/src/domain/verification/verificationForm.ts`
- `apps/mobile/src/domain/verification/__tests__/verificationForm.test.ts`
- `apps/mobile/src/services/verification/seasonal.ts`
- `CLAUDE_HANDOFF.md`

**ملفات معدّلة (M):**
- `supabase/tests/rls.test.mjs`
- `apps/admin/src/app/(dashboard)/layout.tsx`
- `apps/admin/src/components/NavLinks.tsx`
- `apps/admin/src/features/audit/domain/audit.ts`
- `apps/admin/src/features/heroes/domain/heroForm.ts`
- `apps/admin/src/features/heroes/domain/skillForm.ts`
- `apps/admin/src/lib/i18n/ar.ts`
- `apps/admin/src/lib/i18n/en.ts`
- `apps/mobile/app.json`
- `apps/mobile/package.json`
- `apps/mobile/src/app/account/verify.tsx`
- `apps/mobile/src/app/auth/login.tsx`
- `apps/mobile/src/domain/account/authErrors.ts`
- `apps/mobile/src/domain/account/__tests__/authErrors.test.ts`
- `apps/mobile/src/i18n/locales/ar.ts`
- `apps/mobile/src/i18n/locales/en.ts`
- `apps/mobile/src/services/auth/authService.ts`
- `apps/mobile/src/services/verification/verificationService.ts`
- `package-lock.json`
- `MOBA_PRO_ROADMAP.md`
- `PROGRESS.md`

## نتائج الفحص التلقائي

| الفحص | النتيجة |
| --- | --- |
| `npm run validate-seed` | OK (v4, schema 2): 133 heroes (12 editorial + 121 reference), 541 skills, 214 counters, 104 items, 6 emblems, 12 spells, 12 builds, 5 lane guides |
| `npm --workspace @abouelela/mobile run typecheck` | 0 errors (`tsc --noEmit` + `tsconfig.test.json`) |
| `npm --workspace @abouelela/mobile run test` | 96 tests · 96 pass · 0 fail |
| `npm --workspace @abouelela/admin run typecheck` | 0 errors |
| `npm --workspace @abouelela/admin run test` | 74 tests · 74 pass · 0 fail |
| `packages/shared` `tsc --noEmit` | 0 errors |
| `npm run test:db` (PGlite، كل الـ migrations 001→013) | 224 PASS · 0 FAIL |
| `next build` (admin) | Compiled successfully، الـ route `/verifications` موجود |
| `process-game-assets --check` / `import-game-facts --check` / `assets:check` | up to date (823 images) / seed up to date / up to date |
| فحص حي | لوحة الأدمن على Emulator محلي بيشغّل الـ migrations الحقيقية: 3 طلبات معلّقة، رفض الموافقة لحساب MLBB متكرر، موافقة 90 يوم، رفض بسبب، صور عبر Signed URLs، AR + EN، تسجيل في الـ Audit log |

## ما تم إنجازه مقابل ما هو ناقص (مقارنة صريحة)

| المهندس / التاسك | الحالة | ملاحظات / سبب التأجيل |
| --- | --- | --- |
| **Eng 1.1** جداول البطولات والفرق والـ LFG والمهام والدعم (`010`) | مكتمل | + `team_invite_codes` و `support_ticket_messages`. صيغة البطولة Single Elimination فقط؛ الـ Double Elimination مؤجل لـ migration لاحق |
| **Eng 1.2** RLS + RPCs (تسجيل، Bracket، نتائج، اعتراضات، ترقية الفائز) | مكتمل | لا يوجد أي مسار كتابة مباشر من الموبايل للحالة التنافسية؛ 98 اختبار DB جديد |
| **Eng 1.3** Storage buckets خاصة (`012`) | مكتمل | + bucket ثالث `match-evidence` لصور نتائج الماتشات |
| إصلاح أمني غير مطلوب صراحة (`011`) | مكتمل | ثغرة 009: أي لاعب كان يقدر يوافق على توثيقه بنفسه |
| إصلاح بيانات غير مطلوب صراحة (`013`) | مكتمل | الـ seed (133 بطل) ماكانش ينفع يتخزن في Postgres |
| **Eng 3.1** رفع سكرين شوت التوثيق فعلياً | مكتمل | `expo-image-picker ~58.0.10` + bucket خاص + تحقق مطابق لقاعدة البيانات |
| **Eng 3.2** صفحة مراجعة التوثيق في الأدمن | مكتمل | |
| **Eng 3.3** Forgot / Reset Password | مكتمل | محتاج إضافة `mobapro://auth/reset` في Redirect URLs على Supabase |
| **Eng 2** المدفوعات (حذف Coins، Edge Function، Web Checkout، `/payments`) | مؤجل | المرحلة B حسب الترتيب المطلوب — وفيه قرار امتثال لازم يتاخد أولاً (شوف المخاطر) |
| **Eng 4** Push Notifications + FlashList/expo-image + Delta Sync | مؤجل | المرحلة B |
| **Eng 5** `sync-mlbbhub.ts` + Passive للـ 76 أداة + شروحات 40 بطل | مؤجل | المرحلة C — وفيه تعارض مع سياسة البيانات (شوف المخاطر) |
| **Eng 6** اختبارات + مراجعة RLS + CI + RELEASE_CHECKLIST | جزئي | اختبارات `evaluateSeasonalVerification` و `payment_orders` (RLS) والبطولات اتعملت في المرحلة دي؛ الباقي (CI، اختبارات المدفوعات الكاملة، محرك الدرافت) في المرحلة C |
| واجهة البطولات / الفرق / الـ LFG في الموبايل والأدمن | مؤجل | الـ schema والـ RPCs جاهزين؛ الواجهات ماكانتش ضمن مهام المرحلة A |

## النواقص والمخاطر والأسئلة المفتوحة لـ Gemini

1. **امتثال Google Play (أهم نقطة قبل المرحلة B):** بيع منتجات رقمية (`cosmetic`, `pro_pass`) جوه تطبيق Android منزّل من Google Play لازم يمر بـ Google Play Billing. توجيه المستخدم من جوه التطبيق لـ Web Checkout (InstaPay / Vodafone Cash / Fawry) لنفس المنتجات الرقمية غالباً مخالف لسياسة Payments ممكن يسبب رفض أو إيقاف التطبيق. **سؤال:** هل الـ Web Checkout هيكون لبيع منتجات رقمية للاعبين من برّه التطبيق بس (موقع)، ومن غير أي لينك أو زرار جوه نسخة Play؟
2. **البطولات المدفوعة بجوايز:** رسوم دخول + جوايز ممكن تتصنّف قمار/مسابقة بجوايز حسب القانون المصري وسياسة Google Play لـ Real-Money Gambling/Contests. **سؤال:** هل فيه رأي قانوني؟ الـ schema يدعم `entry_fee_egp = 0` كبداية آمنة.
3. **`scripts/sync-mlbbhub.ts` (Eng 5.1):** سحب tier/builds/counters تلقائياً من mlbbhub.com يتعارض مع قواعد `CLAUDE.md` (منع نسخ النصوص والتقييمات والـ tiers ونسب الفوز من طرف ثالث) وغالباً مع شروط استخدام الموقع. المقترح: السكربت يقرأ حزمة حقائق محلية يوفرها المالك (زي `import-game-facts.ts` الحالي) بدل الـ scraping. **سؤال:** نعتمد ده؟
4. **عدد الكاونترات:** الطلب ذكر 745 كاونتر، الموجود فعلاً في الـ seed هو **214** (32 تحريري + 182 ماتشات رسمية `reference`). الـ validate-seed بيأكد الرقم.
5. **Eng 5.2/5.3 (Passive للـ 76 أداة وشروحات 40 بطل):** النصوص دي محتاجة مصدر (نص اللعبة) أو كتابة تحريرية بشرية؛ كتابتها بدون مصدر = خطر أرقام غلط. والـ "S/A-Tier" مش موجود في الـ seed لأننا مش بنستورد tiers طرف ثالث. **سؤال:** نحدد قايمة الـ 40 بطل إزاي؟
6. **مراجعة RLS مطلوبة:**
   - `has_active_verification(uuid)` متاح لأي مستخدم مسجّل لأي `user_id` → بيكشف هل لاعب معيّن موثّق ولا لأ (تسريب بسيط). هل نقصره على نفس المستخدم + الأدمن؟
   - الـ rosters عامة (`team_members` قراءة للجميع) → بتكشف `user_id`s. مقبول للبراكيت العامة؟
   - `tournament_matches` تحديث مباشر مسموح للأدمن (للجدولة) — النتايج نفسها بتعدّي على RPCs. هل نقصر الـ policy على عمود `scheduled_at` بـ trigger؟
7. **Jobs مجدولة غير مفعّلة:** `expire_player_verifications()` و `finalize_stale_match_reports(24)` محتاجين `pg_cron` على Supabase (مش مضافين لأن الـ extension بتتفعّل من الـ Dashboard).
8. **إعدادات Supabase يدوية:** Redirect URL `mobapro://auth/reset`، وتأكيد إن الـ buckets اتعملت بعد تشغيل `012` (بيكتب في `storage.buckets`).
9. **تسجيل بطولة مدفوعة:** الحالة `pending_payment` جاهزة، لكن ربطها بـ `payment_orders` وتحويلها لـ `registered` بعد الدفع هيتعمل في Eng 2.
10. **تحقق حي غير كامل:** مفيش مشروع Supabase حقيقي متوصّل؛ الفحص الحي اتعمل على Emulator محلي بيشغّل نفس الـ migrations (مش ضمن الريبو). رفع الصورة من موبايل حقيقي لسه محتاج تجربة على جهاز/Expo Go.
11. **ملفات من جلسة سابقة محتاجة مراجعة:** `apply-moba-pro-update.ps1`, `start-mobile.bat`, `apps/mobile/src/services/billing/webCheckout.ts`, `hybridMedia.ts`.
12. **عدم اتساق في `CLAUDE.md`:** لسه بيقول "No real payment code ships before…" بينما `181c808` أضاف كود دفع حقيقي — محتاج تحديث القاعدة أو الكود.

## اقتراح المرحلة التالية

1. **Eng 2 — المدفوعات بعد حسم الامتثال:** حذف بقايا Coins، Edge Function `verify-google-play-receipt` (تحقق سيرفر + Idempotent على `external_transaction_id`)، RPC تأكيد طلبات الـ Web بإيصال من الـ bucket الخاص، صفحة `/payments` في الأدمن، وربط `pending_payment` في البطولات.
2. **Eng 4 — الإشعارات والجداول:** `user_push_tokens` + `expo-notifications`، إشعار الموافقة/الرفض، تذكير قبل انتهاء الـ 90 يوم بـ 7 أيام، مواعيد الماتشات، وتفعيل `pg_cron` للـ jobs، وفحص `dataVersion` في الخلفية.
3. **واجهات البطولات والفرق والـ LFG** في الموبايل + إدارة البطولات في الأدمن (إنشاء، Bracket، حل الاعتراضات) فوق الـ RPCs الجاهزة، مع اختبارات واجهة وصور AR/EN.
