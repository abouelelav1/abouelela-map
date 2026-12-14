# ABOUELELA MAP — Progress Log


## Task 1 — Monorepo foundation (2026-12-14)
- npm workspaces monorepo: `apps/mobile` (Expo SDK 58 + Expo Router, `src/app`), `packages/shared` (`@abouelela/shared`), `supabase/` (CLI config + migrations dir).
- Strict TypeScript everywhere (`strict`, `noUncheckedIndexedAccess`), `@/*` path alias in mobile.
- `apps/mobile/src/theme/theme.ts`: Gaming Premium dark tokens (colors, role colors, spacing, radius, type scale, shadows, navigation theme).
- Shared constants: locales, roles, lanes, difficulties, item categories, data sources, admin roles; `LocalizedText` + `localize()`.
- Verified: `tsc --noEmit` clean in mobile + shared; `expo export --platform android` bundles successfully.

## Task 2 — Bilingual i18n + 5-tab shell (2026-12-14)
- `i18next` + `react-i18next` with typed resources (`src/i18n/locales/en.ts` defines the shape, `ar.ts` is checked against it); device language detection via `expo-localization`, Arabic default.
- Persisted language in a Zustand store (AsyncStorage). Root layout holds the splash until the locale is known, then aligns `I18nManager` RTL/LTR and reloads once if needed (reload-loop guard in `src/lib/direction.ts`).
- RTL helpers (`src/lib/rtl.ts`): `ltr()` Unicode isolate for English game terms inside Arabic, direction-aware chevrons; screens use logical layout (`row`, `textAlign: 'left'`) that RN mirrors.
- `LanguageSwitcher` segmented control (Profile → Settings). `expo-localization` plugin with `supportsRTL`.
- Tabs: Home, Heroes, Compete, Explore, Profile (Ionicons, gold active tint). Compete/Explore hubs list upcoming tools with a "Coming soon" badge until their tasks land.
- Verified: `tsc --noEmit` clean; Android bundle exports.

## Task 3 — Supabase schema + RLS (2026-12-14)
- `supabase/migrations/001_v1_schema.sql`: enums (roles, lanes, difficulty, item categories, skill slots, data source, admin role, draft side/action, locale) and all 16 tables plus `data_versions` (offline snapshot feed) and a `public_profiles` view for build author names.
- Game knowledge uses stable slug PKs, bilingual jsonb validated by `is_localized()`, and always carries `data_source` + `game_version_id`.
- RLS on every table: anon/auth read published knowledge; only `admin_roles` members write it; profiles, game accounts and drafts are owner-only; builds public/owner/admin; audit logs admin-read, trigger-written only.
- Triggers: profile auto-creation on sign-up, `updated_at`, audit trail (actor = `auth.uid()`), players can't self-verify MLBB accounts, max 5 picks/bans per side, single current patch.
- `npm run test:db` applies the migration to in-memory Postgres (PGlite) and runs 25 RLS/constraint assertions — all passing.

## Task 4 — Bilingual seed dataset (2026-12-14)
- `packages/shared/seed/mlbb-seed.json`: 12 heroes (Tigreal, Franco, Chou, Balmond, Saber, Ling, Eudora, Kagura, Layla, Miya, Rafaela, Estes) with ratings, Early/Mid/Late tips, combos and 48 skills; 33 counter relationships (effectiveness, reason, key skills, counter items, mistakes); 20 core items + 8 components with passives, when/when-not to buy, alternatives and 29 recipe links; 6 emblems with talents; 10 battle spells; 12 editorial builds.
- Everything is AR/EN, labelled `editorial` + patch `1.9.62`, with an explicit "not official Moonton data" disclaimer in `meta`.
- `packages/shared/src/schemas.ts`: Zod schemas + inferred types for the whole dataset and `findDatasetIntegrityIssues()` (broken IDs, duplicates, missing passive/ultimate, foreign key skills, emblem talents). Seed passes with zero issues.
- Shared package exports the seed at `@abouelela/shared/seed/mlbb-seed.json`.
