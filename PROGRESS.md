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
