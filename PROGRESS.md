# MOBA PRO — Progress Log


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

## Task 5 — Offline SQLite engine (2026-12-14)
- `apps/mobile/src/db/`: local schema with `PRAGMA user_version` migrations; validated dataset records stored as JSON plus indexed columns (roles/lanes/difficulty/tier, normalised AR/EN `search_text`).
- `bootstrap.ts` imports the bundled `mlbb-seed.json` on first launch (or when an app update ships a newer seed); never downgrades a remotely synced dataset.
- `sync.ts` pulls the newest published Supabase `data_versions` snapshot: schema-version gate, SHA-256 over `canonicalJson(payload)` (expo-crypto), Zod + referential-integrity validation, then an atomic transactional import.
- `repository.ts` queries: hero filters, featured/meta heroes, skills, countered-by / strong-against, items + recipes (both directions), emblems, spells, builds, current patch, data info, and global search across heroes/counters/items/emblems/spells with Arabic spelling normalisation.
- TanStack Query hooks (`networkMode: 'always'`, keys under `['game']`, invalidated after a sync) and `GameDataProvider` with loading / error-with-retry states. Profile shows the installed data version, patch, origin and a "Check for updates" action.
- Supabase public client (`src/lib/supabase.ts`) reads only `EXPO_PUBLIC_*` URL + anon key; app runs fully offline when unset.
- `npm test -w @abouelela/mobile`: 15 engine tests on Node's built-in SQLite (bootstrap, filters, Arabic search, counters, recipes, search, sync update / checksum mismatch / broken refs / unsupported schema / rollback) — all passing. Typecheck covers app + tests.

## Task 6 — Gaming Premium UI kit (2026-12-14)
- `apps/mobile/src/components/ui/`: `HeroCard` (grid tile / list row, tier + META flags, difficulty pips, selected state), `HeroAvatar` (role-tinted monogram — no Moonton artwork bundled), `ItemTile` + `ItemIcon` (tile / row / chip variants, category icon + colour, tier-3 gold frame, price, slot/quantity badge), `RoleBadge`, `TierBadge`, `EffectivenessBar` (animated 0–100, colour + verbal band, RTL-safe fill, a11y progressbar), `SearchBar` (input or button mode, clear action, RTL text alignment), generic `FilterChips<T>` (multi / single with "All"), `SkeletonBlock`/`SkeletonCard`/`SkeletonList` (shared pulse, hero/row/item/detail shapes), `EmptyState`, `ErrorState`, `SectionHeader`, `DataSourceBadge` (editorial/community + patch).
- `useLocalized()` hook picks AR/EN from `{ en, ar }` values. New `ui.*` and `itemCategory.*` strings in both languages.
- All colours from `theme.ts`; accessibility roles/labels/states on interactive elements.

## Task 7 — Home screen + Global Search (2026-12-14)
- Home (`app/(tabs)/index.tsx`): greeting + current patch badge (from the offline `game_versions`), search bar that opens the search modal, dismissible guest onboarding banner (persisted), 2×2 quick access (Heroes, Counters, Items, Draft → their hubs), featured meta heroes carousel with source/patch badge, and "hardest counters right now" cards with effectiveness bars. Every data block has skeleton, empty and error-with-retry states.
- Global Search modal (`app/search.tsx`): autofocused input, 180 ms debounce, offline results grouped into Heroes / Counters ("Who counters X?") / Items / Emblems / Battle Spells, persisted recent searches (remove / clear), suggestions, skeleton / no-results / error states. Items, emblems and spells open a `QuickViewSheet` (stats, passive, when / when NOT to buy, talents, cooldown, tips, source badge).
- Hero and counter results navigate to `/hero/[id]` (screen delivered in Task 8).
- New `stats.*`, `quickView.*`, `search.*`, `home.*` strings in AR/EN (with Arabic plural forms).

## Task 8 — Heroes List + Hero Details (2026-12-14)
- Heroes tab (`app/(tabs)/heroes.tsx`): instant AR/EN search (120 ms debounce, previous results kept while typing), multi-select Role (role-coloured) / Lane / Difficulty chips with "All" and "Clear filters", live hero count, virtualised 3-column `FlatList` grid; skeleton grid, empty state with clear-filters action, error retry.
- Hero Details (`app/hero/[id].tsx`, `src/features/hero/`): banner (avatar, tier, roles, difficulty, source/patch), tabs Overview (overview, specialties, lanes, editorial 0–100 ratings, Early/Mid/Late tips) · Skills (slot-coloured skill cards with CD/mana, combos as skill sequences) · Builds (ordered 6-item builds with total cost, emblem + talents, battle spell, notes, recommended emblems/spells → quick view) · Counters (countered-by cards with effectiveness, reason, key skills, counter items, mistakes; strong-against list). `?section=counters` deep link from search; not-found / loading / error states.
- Added `getSkillsByIds` query (+ test; 16 engine tests passing).
- Web preview support (`react-native-web`, Metro wasm + COOP/COEP headers for expo-sqlite, `.claude/launch.json`). Verified Home, Heroes filters, Hero tabs, Search and Arabic RTL in the browser. Fixes found there: hero/item tiles collapsing in horizontal lists, clipped tab labels, uneven build item grid, `I18nManager.swapLeftAndRightInRTL` missing on web (now guarded; web flips `document.dir`), and Arabic lines starting with English terms rendering out of order (RLM base-direction mark on Arabic UI strings and data text).

## Design pass — Task 6 UI kit to DESIGN_SPEC.md (2026-12-14)
- Added `expo-linear-gradient` + `react-native-svg`; theme gains spec `gradients` (screen `#16102B→#09090F`, highlight `#7C3AED→#4C1D95`, primary, gold, card, fade-to-background) and `glow` tokens.
- New SVG/gradient primitives: `GlowRing` (gradient stroke + layered halo, clipped content), `RatingRing` (270° gold→purple gauge with concentric stat arcs), `RoleIcon` (original per-role SVG glyphs, badge mode), `GradientBackground`, `GradientCard` (surface / highlight), `GradientButton`, `CategoryTabs` (gradient active tab strip), `StatTile` (KPI card).
- Restyled: `HeroAvatar` → glowing ring + gradient monogram + optional role badge on top; `ItemIcon`/`ItemTile` → circular glowing icon with gold price pill overlapping the bottom (`grid` = items-guide cell with name + passive summary, `slot`, `row`, `chip`); `RoleBadge` uses role glyphs; gradient active chips, section accent bars, hero tiles with role-tinted glow and gold META flag; every `Screen` sits on the spec gradient; tab bar has a glowing raised center action (Compete).
- Builds now carry `spareItemIds` (≤2) and `skillPriority` (e.g. ULT → S1 → S2): Zod schema + integrity checks, editorial seed values for all 12 builds, Supabase migration `003` (`builds.skill_priority`, `build_spare_items` with RLS mirroring `build_items`). DB test runner applies every migration; 29 assertions pass.

## Design pass — Task 7 Home to DESIGN_SPEC.md (2026-12-14)
- Home now follows the purple/gold references: gradient screen background, **Hero spotlight** banner on the `#7C3AED→#4C1D95` highlight gradient (gold tag, big name, role glyph badges, gold CTA) with an SVG **rating ring** (editorial score + offense/durability arcs), **3-column KPI cards** (heroes / items / matchups counted from the offline dataset), guest card with glowing ring icon and gradient buttons, quick-access tiles with role-tinted gradients and glowing icon rings, glowing hero tiles, counter cards with role badges above portraits.
- `heroGuideScore()` = editorial tier baseline (S 8.5 · A 7.5 · B 6.5 · C 5.5) moved ±1 by the strongest editorial rating; always labelled "Editorial score" (not an official stat). Unit test added (17 tests passing).
- Visual-only `GradientButton` mode (no `onPress`) to avoid nested buttons inside pressable cards.

## Phase A — Visual overhaul (2026-12-14)
- Team operating model, engineering depth, UI stack, data policy and monetization rules added to `CLAUDE.md`.
- Installed and used: `expo-blur` (tab bar, floating back button), `react-native-reanimated` (+ worklets; tab content/banner entrances), `expo-image` (licensed artwork with cache + cross-fade), `@shopify/flash-list` (Heroes grid), `expo-haptics` (tab presses, hero tabs), `lucide-react-native` (tab bar, back button), `expo-font` + `@expo-google-fonts/cairo` / `rajdhani`.
- Typography: branded `Text` (Cairo by default with weight→family mapping and extra Arabic line height; `numeric` → Rajdhani for scores, prices, tiers, slot tags). Every screen uses it. Web RTL: `isRTL()` follows `document.dir`, and `Text` mirrors `textAlign` there (native mirrors on its own).
- Obsidian tone: cards `#12101E → #09090F`, featured cards with a thin `rgba(124,58,237,0.45)` glow border; purple/gold only on buttons, badges and glows. Role badges on `#1E1B2E` with coloured border and white text.
- `HeroArtwork`: multi-layer portrait/banner — `imageUrl` via expo-image when licensed, otherwise a deterministic SVG composition (role radial backdrop, rune rings, energy slashes, role silhouette, sparks, Rajdhani monogram); automatic fallback on load errors. `HeroAvatar` wraps it in the glow ring. Schema: `Hero.imageUrl`, `Item.iconUrl` (DB `image_url` columns; migration `004_media_urls.sql` makes them https-only).
- Home: "Meta hero" card (obsidian + artwork + rating ring), guest card moved to Profile only. Tab bar: blur, height 74 + inset, bottom padding 12, label line height 18 (no clipped Arabic dots), raised glowing center action.
- Hero Details rebuilt on the hero-guide layout: full-bleed artwork banner fading into `#09090F` with "Hero guide" tag, bold name, role/lane/difficulty pills; rating ring + 5 compact stat bars; gradient tab strip (Builds first); guide card with 6 glowing 56px build slots + gold price pills, divider + 2 Spare Items, Emblem & Talents circles, Skill upgrade priority (ULT → S1 → S2 with arrows, RTL-aware), Battle Spell circles, Countered By portraits.
- Editorial score is now tier baseline (S 8.5 · A 7.5 · B 6.5 · C 5.5) ±1 by the hero's strongest editorial rating — always labelled editorial.
- Data: bundled dataset bumped to v2 so installs re-import builds with spare items; repository fills defaults for rows from older schemas (tested). Engine/unit tests: 20 passing. Screens checked in AR (RTL) and EN in the preview: Home, Heroes, Hero Details.

## Phase B — Partner Stores, Cosmetics Shop, wallet & billing seam (2026-12-14)
- **Database (`002_partners_monetization.sql`)**: `partners`, `partner_offers`, `sponsored_placements`, insert-only `offer_clicks`, `cosmetic_items`, `user_cosmetics` (one equipped item per type), `wallets`, `wallet_transactions` (ledger with balances-after and unique `external_ref` against receipt replay). Indexes, soft delete, audit + `updated_at` triggers, wallet auto-created per profile. RLS everywhere: the public reads only live content, players read only their own wallet/ownership, and writes to wallets/cosmetics are revoked from clients. Server-side functions only: `record_offer_click` (validates the live offer, dedupes a device within 10s), `purchase_cosmetic_with_coins`, `equip_cosmetic` / `unequip_cosmetic`, admin/service-role `grant_cosmetic` / `credit_wallet`. 59 PGlite assertions pass, including the generated cosmetics seed loading twice.
- **Shared**: Zod schemas/types for partners, offers, placements, cosmetics, wallet (`monetization.ts`); `seed/cosmetics.json` (19 original cosmetics: Mythic Gold, Cyber Purple, Crimson Flame, Emerald Void frames + themes, banners, titles, badges) → `npm run seed:cosmetics` writes `supabase/seed/cosmetics.sql`; `seed/sample-partners.json` = **fictional** demo catalogue, flagged `isSample` and labelled "Sample / تجريبي", used only when no Supabase backend is configured.
- **Mobile layers**: `domain/partners` (live window, days left, discount badge, savings, filtered/sorted feed, placements by slot/hero) and `domain/cosmetics` (rarity, loadout = equipped + live preview, purchase pre-check, levels) with 9 new unit tests (29 total); `repositories/` (Supabase + sample/bundled implementations, row mappers, offline cache fallback); `services/` (offer click tracker with offline retry queue + per-install device id, local analytics buffer, `billing/BillingService` interface + `UnavailableBillingService` until RevenueCat / Google Play Billing at launch); TanStack hooks; Zustand try-on store.
- **Screens**: Partner Stores (sponsored featured card, search incl. Arabic, category tabs, verified + governorate filters with Arabic names, offer cards with discount ribbon, expiry and EGP prices, skeleton/error/empty/offline notice); Offer detail (promo code copy with haptics, redeem / WhatsApp / website, terms, partner card, click tracking, disabled actions for samples); Cosmetics Shop (coins pill, XP/level bar, **live preview** PlayerCard, type tabs, rarity tiles with animated SVG frames, Buy/Equip/sign-in states mapped from server errors); Profile (equipped frame/theme/banner/title/badge, wallet + 2×2 KPI grid when signed in, guest card, links to Shop and Stores); Home `home_banner` sponsored slot; Explore links.
- Checked in the preview in EN and AR (RTL): Stores, Offer detail, Shop with try-on, Profile, Home banner. Fixes found there: double gap under empty offer actions, try-on tag covering the price, English governorate names and Rajdhani on Arabic rarity labels.

## Task 9 — Counter Heroes System + 2-hero comparison (2026-12-14)
- `domain/counters/compare.ts`: direction-safe `findCounter`, `compareHeroes` (5 editorial stat deltas, ≥15-point edges, shared roles/lanes, head-to-head entries, verdict from editorial counter effectiveness — `no_data` when there is none, never a guess) and `effectivenessTier` (hard ≥80 / strong ≥65 / situational). 5 new unit tests (34 total).
- `HeroGrid` / `HeroPickerSheet` (search + role filters, disabled/selected heroes) reused by the counter picker and Compare (and later the Draft Assistant); `BackHeader` (direction-aware back).
- `/counters` (pick the enemy hero) → `/counters/[heroId]` laid out like ref 03: full-bleed artwork, gold "HERO COUNTER / كاونتر البطل" tag, big name, top-5 counter portraits with role badges and %; ranked expandable `CounterDetailCard`s (tier pill, effectiveness bar, why it counters, key skills coloured by slot, counter items → quick view, mistakes, source/patch); "strong against" list; Compare shortcut.
- `/compare?a=&b=`: VS slots with pickers and swap, verdict card, mirrored stat bars, edges, head-to-head reasons with source badges, shared roles/lanes; same-hero / empty / loading / error states. Hero Details Counters tab now uses the same expandable cards + "Compare" button. Compete tab links are live.
- `HeroArtwork` gains `monogram={false}` for banners under big titles (Counters header, Hero Details, Home Meta hero).
- Checked in AR (RTL): picker, Layla counters, Saber vs Layla.

## Task 10 — Items & Equipment Guide (2026-12-14)
- `domain/items/guide.ts`: guide tabs (Attack · Magic · Defense · Movement · Jungle/Roam), tier filter, sorting (final items first / cheapest / most expensive), Arabic + English search across tabs, recipe cost (components + combine gold, never negative) and a cycle-safe upgrade tree. 6 new unit tests incl. seed component integrity (40 total).
- `/items` (ref 04): gradient category tabs, tier + sort chips, count, 2-column glowing item grid (circle icon with overlapping gold price pill, name + passive summary), skeleton/empty/error.
- `/items/[id]`: highlight header (96px glowing icon + price pill, category/tier tags), attributes, passive, upgrade path tree (components with quantities and their own components, combine cost, "builds into"), when to buy / when NOT to buy, alternatives, source/patch badge.
- `ItemIcon` now shows a licensed `iconUrl` through expo-image (cached, cross-fade) and falls back to the category glyph on error. Item quick view gains "Open full item guide". Explore → Items is live.
- Checked in AR (RTL): grid and Blade of Despair details.

## Task 11 — Emblems, Battle Spells and Roles & Lanes guides (2026-12-14)
- **Lane guides are real offline game data**, not hard-coded screens: `laneGuideSchema` in shared (title, summary, main roles, early/mid/late rotation, positioning, objectives, mistakes, recommended spells/emblems, source + patch) with integrity checks; 5 editorial guides (EXP, Gold, Mid, Jungle, Roam) written in-house in English + Egyptian Arabic for patch 1.9.62; dataset bumped to v3 (`laneGuides` defaults to `[]` so older remote snapshots still parse).
- Local SQLite schema v2 (`lane_guides` table; v1 installs migrate in place), importer, `getLaneGuides` / `getLaneGuide`, hooks. Engine tests: guides imported in lane order + v1→v2 migration (42 tests).
- Supabase `005_lane_guides.sql`: `lane_guides` (localized JSON checks, soft delete, audit + updated_at) with `lane_guide_spells` / `lane_guide_emblems` join tables (real FKs, indexes); RLS = public reads published live guides, admin-only writes. 5 new PGlite assertions (64 total).
- Screens: `/emblems` (role filter, attributes, talents by tier), `/spells` (lane filter, cooldown, best roles/lanes, pro tips), `/lanes?lane=` (lane tabs, summary + main roles, gold-node rotation timeline, positioning/objectives/mistakes, recommended spells & emblems → quick view, heroes for the lane). Explore links live.
- Checked in AR (RTL); fixed the Arabic spells title wrapping with broken parentheses.

## Task 12 — Builds system: browse, details, creator, share (2026-12-15)
- **Domain** (`domain/builds/`): `draft.ts` (editable draft, `validateDraft` → hero/title/notes limits, 6 distinct items, one pair of boots, spares not in core; `draftToBuild` validated by the shared `buildSchema`; slot place/move, one-talent-per-tier, cost) and `share.ts` (`AMB1.` URL-safe build codes with Arabic round-trip, strict decoding of untrusted codes, chat-friendly share text). 8 new unit tests (50 total).
- **Backend**: `006_save_build_rpc.sql` — `save_my_build(jsonb, is_public)` writes builds + 6 `build_items` + ≤2 spares in one transaction and `delete_my_build(uuid)`; both `security invoker` (RLS still applies), revoked from anon, server-side validation (6 distinct items, one boots, title/notes limits) and an explicit refusal to overwrite another player's build. 9 new PGlite assertions (73 total).
- **Repository**: `LocalFirstUserBuildsRepository` — saves to the device first (never lost offline / as a guest), mirrors to Supabase via the RPC when signed in, `syncPending` retries unsynced builds on sign-in; corrupt local entries are skipped, not fatal.
- **Screens**: `/builds` (Editorial / My builds tabs, Arabic+English hero search, sync + public tags, new build, import code sheet), `/builds/[id]` (hero guide layout reused from Hero Details, share sheet, copy code, customize, edit, delete with confirm, saved banner), `/builds/create` (hero picker, name, 6 ordered slots with move/replace/remove, spares, emblem + tiered talents, spell, lane, skill priority, notes, public toggle when signed in, inline validation). Explore → Builds is live. Analytics: build_viewed/saved/deleted/shared/imported.
- Checked in AR: list, details, customize → replace slot 1 → save (device), My builds tab, empty-save validation.

## Task 13 — Draft Assistant 5v5 (2026-12-15)
- **Engine** (`domain/draft/engine.ts`, pure + fully explained): `analyzeTeam` (best lane assignment by exhaustive 5×5 search, damage mix derived from roles, frontline/CC/sustain from editorial ratings → weaknesses `no_frontline`, `low_cc`, `no_magic_damage`, `no_physical_damage`, `no_sustain`, `fragile`, `low_mobility` and strengths); `analyzeDraft` → pick suggestions (counters enemy picks, risk when countered, fills an open lane, fixes weaknesses, patch tier), ban suggestions (heroes that counter our picks, meta tier, lanes the enemy still needs), head-to-head matchups and a −100…+100 draft advantage. Every score ships with structured reasons; `sanitizeDraft` drops duplicates/unknown ids. 10 unit tests (60 total).
- **Screen** `/draft` (Compete → Draft Assistant): ally / enemy / ban boards (5/5/10) with the shared hero picker (used heroes disabled), tap-to-remove, haptics; tabs for suggested picks (one-tap Pick), suggested bans (one-tap Ban) and analysis (advantage meter, lane coverage, weaknesses/strengths, enemy weaknesses, key matchups). The draft persists across restarts (zustand + AsyncStorage); reset in the header. Clear "editorial data only — not live win rates" disclaimer with the patch.
- Checked in AR: empty state, enemy Layla → Saber/Ling/Chou suggested with % reasons, pick from suggestion, 3v3 analysis.

## Task 14 — Supabase Auth + player profile (2026-12-15)
- **Onboarding**: first launch opens `/welcome` (language switch, value points, Create account / Log in / Continue as guest). Guest mode keeps every Game Intelligence screen working; the choice persists (`onboardingDone`), and signed-in players skip it. In builds without Supabase credentials the screen says accounts are unavailable and offers guest mode only.
- **Auth** (`services/auth/authService.ts`, interface + Supabase and Unavailable implementations): e-mail/password sign-in and sign-up (display name + locale passed to the `handle_new_user` trigger), e-mail-confirmation state, password-reset e-mail, sign-out that drops account-scoped caches. Errors map to stable codes (`domain/account/authErrors.ts`) with AR/EN messages. Screens `/auth/login` and `/auth/register` with the new `FormField` (labels, inline errors, password reveal, RTL-aware, LTR e-mail/ID input).
- **Profile**: `ProfileRepository` (Supabase) + hooks; Profile tab shows the real display name and initials, country, member-since, the MLBB ID/Server with a **"Self-reported · not verified"** badge (or Verified), favourite roles/heroes, My builds count, Edit profile and Log out (with confirm). `/account/edit` covers display name, country (Egypt first, Arab world, then major MLBB regions; AR/EN names), up to 3 roles, up to 10 heroes (hero picker) and the optional MLBB ID + Server ID + in-game name (Arabic digits accepted), plus a clear "we never ask for your MLBB password" notice.
- **Backend** `007_profile_game_account.sql`: editing a verified MLBB link now drops its verification; `set_my_game_account()` (security invoker, authenticated only) sets, changes or clears the primary link in one call. 9 new PGlite assertions (82 total), including profile ownership and the name check.
- **Validation** mirrors the database (`domain/account/validation.ts`); 7 new unit tests (67 total).
- Checked: AR first-launch Welcome → guest → Profile; with a dummy local endpoint, register validation (4 field errors) and login network error; EN Draft Assistant layout. A real sign-in still needs a Supabase project URL + anon key in `.env`.

## Brand artwork pass — PRD v2 §3.3 (2026-12-15)
- **App icon** (`app.json`): store icon `assets/images/app/app-icon.png` (1024²), Android adaptive icon (emblem inset to the launcher safe zone on `#09090F`), splash emblem and web favicon, all derived from the `app-icon.jpg` master.
- **`BrandBanner`** (`components/ui/BrandBanner.tsx`) + `lib/brandImages.ts`: full-bleed `expo-image` artwork with obsidian reading-side and bottom scrims. The art keeps its subject on the trailing edge in both directions (as-is in RTL, mirrored in LTR), so Arabic and English text never sit on the character.
- **Home → Meta hero** card now uses `home-spotlight-banner` as its real background; hero avatar + name/title, roles, gold CTA and a compact editorial rating ring stay on the reading side.
- **Cosmetics store** header uses `cosmetics-store-banner` behind the store title with a gold "Profile Flex Store" eyebrow; back + coins moved to a top bar.
- **Welcome** screen shows the real emblem instead of the "AM" monogram.
- Bundled banners are 1440px derivatives (~100 KB each instead of ~1.9 MB); the full-size masters stay in `assets/images/`.
- Checked: mobile typecheck, 67 unit tests, `expo config` resolves all icon paths; Home, store and Welcome in AR (RTL) and EN (LTR) on a 375px viewport, no console errors.
## Visual assets: original JPGs + drop-in image slots (2026-12-15)
Owner update (overrides PRD v2 where they conflict): quality over speed, no fixed deadline; the three brand images are used as the original JPGs with their original names; every other image is a drop-in file listed in `ASSETS_NEEDED.md` with a dark fallback until it exists.
- **Brand JPGs** (supersedes the 1440px derived copies from the previous entry, which were removed): `app.json` icon, Android adaptive foreground, splash image and web favicon → `assets/images/app-icon.jpg`; Expo's `@expo/image-utils` generated valid PNG launcher icons from it (432/192/180 px). Home meta-hero card and cosmetics store header load `home-spotlight-banner.jpg` / `cosmetics-store-banner.jpg`. Trade-off: ~1.9 MB each, so on web they paint ~0.2–1 s after the card; on a phone they are local files.
- **Slot system**: `src/assets/asset-slots.json` (11 slots: path pattern, ratio, size, transparency, data source, Arabic notes) is the single source of truth. `scripts/asset-manifest.cjs` scans `assets/images/<slot folders>/`, writes `src/assets/localAssets.generated.ts` (one static `require` per file that exists; React Native cannot require missing files) and regenerates the root `ASSETS_NEEDED.md` from the bundled hero / item / emblem / spell / cosmetics / partner data, with ✅ present, ⬜ missing, ⚠️ wrong ratio (reads PNG/JPEG/WebP headers) and a list of misnamed files. `metro.config.js` runs it on every start and keeps a watcher during development (skipped on CI/EAS); `npm run assets`, `assets:check`, `assets:watch`.
- **Runtime**: `resolveAsset(slot, id, remoteUri)` → bundled file, then https URL (admin), else null. `AssetImage` + `DarkFallback` (obsidian gradient, purple core glow, faint icon). Wired into `HeroArtwork` (banner → portrait → `imageUrl` → SVG art), `ItemIcon`, emblem / spell cards and quick view, `AvatarFrame` (transparent border PNG over the avatar, centre ≈70%), `ThemeBackdrop` (+ legibility scrim), `BannerArt`, `CosmeticBadge`, `OfferArt` and the partner logo on the offer page. Existing SVG visuals stay as the fallbacks.
- **Tests**: 8 new unit tests (75 total): slot keys, every slot has a real data source, local → remote → none precedence, real JPEG sizes, scanner rules, manifest output + duplicate handling, ASSETS_NEEDED statuses (present / missing / ⚠️ ratio / misnamed), and a guard that the committed generated files match the disk.
- **Checked**: typecheck clean; 75/75 unit tests; shared `tsc` clean; DB migrations OK, 82 PASS / 0 FAIL; `assets:check` up to date. Live in the web preview: copying 10 test images (hero, wrong-ratio hero, misnamed hero, item, emblem, spell, border, theme, profile banner, badge) into the slot folders updated the running app within seconds with no restart, and ASSETS_NEEDED.md marked them; deleting them restored every fallback. AR + EN screenshots of Home, heroes, hero page, emblems, cosmetics store. Test images were removed and never committed.
## Task 15 — Admin dashboard foundation: Next.js + Supabase Auth gate (2026-12-15)
- **App** `apps/admin` (npm workspace `@abouelela/admin`): Next.js 16.5 App Router, React 19.3, TypeScript strict, Tailwind CSS 4 with the shared design tokens (obsidian `#09090F`, surface `#141222`, purple `#7C3AED`, gold `#F59E0B`, glow-border cards), Cairo for Arabic + Rajdhani for numbers/English terms, the original `app-icon.jpg` emblem (copied from the mobile app by `scripts/sync-brand.mjs` before dev/build). Arabic (RTL) by default with an English (LTR) switch kept in an http-only cookie. `npm run admin` starts it on port 3100.
- **Gate** (`src/proxy.ts`, Next 16's renamed middleware): refreshes the Supabase session cookies (`@supabase/ssr`, including its no-cache headers), verifies the JWT with `getClaims()`, reads the role with `current_admin_role()` and lets only `super_admin` / `content_editor` through. The decision table is a pure, unit-tested `decideAccess()`. Every admin layout/page repeats the check on the server with `requireAdmin()` (`auth.getUser()` + role), so a proxy bypass still gets nothing; RLS stays the final authority.
- **Screens**: `/login` (server action, stable error codes, password reveal, keeps `?next=`), `/no-access` (signed-in player without a role), `/not-configured` (missing / placeholder / invalid env, and refuses a service-role or `sb_secret_` key put in a public variable), dashboard shell (sidebar, role badge, language switch, sign-out) with an Overview: account, role capabilities (locked ones greyed), Supabase connection and the current patch from `game_versions`; skeleton `loading`, `error` boundary and 404. Only finished sections appear in the menu.
- **Security**: anon key + the admin's own session only — no service-role key anywhere in `apps/admin`. A valid login without an `admin_roles` row is signed straight back out. `?next=` accepts same-origin paths only (blocks `//host`, `/\host`, encoded and scheme tricks). Sign-out is POST-only (GET → 405). Headers: `frame-ancestors 'none'`/`X-Frame-Options DENY`, `no-referrer`, `nosniff`, restrictive Permissions-Policy, `noindex`, no `X-Powered-By`.
- **Tests**: 21 admin unit tests (access matrix for every route × configured/signed-in/role, open-redirect cases, env validation incl. service-role detection, roles match the `admin_role` enum in migration 001, login error mapping, AR/EN dictionaries have identical keys). 13 new PGlite assertions for the admin gate (95 total): role resolution, guests get no role, players and content editors cannot grant/promote/revoke, grants are audited, editors can edit game data, revocation takes effect immediately. Root `npm test` now runs every workspace's tests.
- **Checked**: `npm run typecheck` (admin, mobile, shared) clean; admin 21/21, mobile 75/75, DB 95 PASS / 0 FAIL; `next build` OK. Live: not-configured page in AR + EN; against a local mock of Supabase Auth/REST (scratchpad only, not committed): deep link → login with `next`, wrong password, player refused and its session removed, super admin lands on the requested page, Overview in EN and AR (desktop + 375px, no horizontal overflow), content editor sees "manage admins" locked, sign-out. A real sign-in needs `apps/admin/.env.local` with the project URL + anon key (see `.env.example`).

## Task 16 — Admin overview + Heroes & Skills CRUD with audit log (2026-12-15)
- **Database** `008_admin_hero_editing.sql`: `heroes.deleted_at` soft delete (indexed) — a trashed hero, its skills and every counter that mentions it (either side) disappear for players; admins still see and restore them. `heroes.specialties` moves from `text[]` to a localized jsonb list (`is_localized_list()`, max 6) so it matches the shared `heroSchema` / offline snapshot; existing strings are kept in both languages (conversion checked on a pre-008 database). Column comments document `base_stats` keys. All writes stay audited by the 001 triggers.
- **Admin** (`apps/admin/src/features/heroes`, `features/audit`): pure domain modules (`heroForm`, `skillForm`, `heroList`, `audit`, `lib/forms`, `lib/db/errors`) + server-only repositories + server actions; every action re-checks `requireAdmin()` + `content.write`, then runs under the admin's own session (RLS + audit actor).
  - **Heroes list** `/heroes`: Arabic-aware search (hamza / yaa / diacritics), role / difficulty / status (active, published, draft, trash, all) / "missing skills" filters in the URL, skills coverage, tier, meta, status badges; empty, no-results, error and skeleton states.
  - **Create / edit** `/heroes/new`, `/heroes/[id]`: AR + EN for name, title, overview, specialties, phase tips and combo descriptions (Arabic inputs RTL, English LTR); roles 1–2, lanes 1–3, difficulty, tier, meta, 0–100 rating sliders, optional base stats, combo builder (skill steps), recommended emblems / spells from the database, https-only image URL, patch, publish toggle. Field-level AR/EN errors, focus/scroll to the first error, values kept on errors. The hero ID is immutable after creation. **Optimistic locking**: saves only apply if `updated_at` is unchanged, otherwise "someone else changed this" — no silent overwrite. Saves redirect back with a notice (post/redirect/get).
  - **Publish / unpublish / move to trash (two-step confirm) / restore** from the hero header; trashed heroes are read-only.
  - **Skills** `/heroes/[id]/skills`: one card per slot (Passive, S1–S3, Ultimate; id `<hero>-<slot>`), AR/EN name + description, cooldown, mana, tags (normalised), save with the same locking, delete with confirm; locked while the hero is in the trash.
  - **History** `/heroes/[id]/history` and **Audit log** `/audit` (filters by data type + action, 30 per page): event badges (created / edited / deleted / published / unpublished / trashed / restored), actor names (You / admin display name / System), field-level before → after diff in the reader's language.
  - **Overview**: content stats (published, drafts, missing skills, trash, changes in 24 h) linking to filtered lists, recent activity, quick actions. Sidebar: Overview, Heroes & skills, Audit log (active-state aware).
- **Tests**: admin 48 unit tests (+27: hero/skill validation and shared-schema compatibility, row round-trip, list filters + Arabic search + stats, audit diff/events/formatting, audited-table list matches the migrations' triggers, DB error mapping); DB 116 PASS (+21 for 008: localized specialties checks, soft delete hides hero + skills + both-direction counters and restore brings them back, skill create/edit/delete audited with actor and old/new values, players blocked, stale-`updated_at` guard, audit log append-only).
- **Checked**: typecheck (admin, mobile, shared) clean; `next build` OK. Live, as `content_editor`, against a local emulator that runs the real migrations in PGlite behind the Supabase Auth/REST API (scratchpad only, not committed): Arabic search, empty submit (13 field errors), create with specialty + combo (combo error first, then success), concurrent edit by a second admin → conflict message, save, skill validation → create → edit → delete, publish (guest sees it) → trash (guests lose it, list hides it) → restore, history with diffs and actors, audit filters + pagination, overview stats, Arabic RTL and English LTR. Two UI bugs found and fixed during the check (stale skill card after delete; cramped diff table on narrow screens).
- **Follow-up**: a mobile web preview left running since before the final generator version kept rewriting `ASSETS_NEEDED.md` with stale code (1 mobile asset test failed); stopped it and regenerated — mobile 75/75, `assets:check` up to date. A 1.1 GB `raw-mlbb-assets/` folder (mlbbhub scrape incl. Moonton art) appeared in the repo root during the session; it is now in `.gitignore`, never committed and not used as a data source.

## Game asset pack — icons (G1, owner decision 2026-12-15)
- Owner unpacked a scraped mlbbhub.com pack into `raw-mlbb-assets/` (data.json + 3,200+ images, ~430 MB). After a written warning about Google Play IP policy, Moonton rights and the old CLAUDE.md rule, the owner chose the full integration; CLAUDE.md "Game Data Policy" now records that decision (icons bundled, splash/skins never in the APK, facts only — no third-party prose).
- `scripts/process-game-assets.ts` (`npm run game-assets`, sharp): hero portraits 192 px, items 128, emblems 128, talents / spells / skills 96 → WebP in `apps/mobile/assets/game/` — **823 images, 3.62 MB** (from ~115 MB of sources). Incremental (re-runs in ~3 s; settings stamp forces a re-encode when sizes/quality change), removes orphans, `--check` for CI, slug aliases (`tank` → `tank-emblem`, `inspire` → `inspire-talent`, `weapon-master` → `weapons-master`, `magic-boots` also as `magic-shoes`), skills keyed `<hero>-<slot>`. Generates `apps/mobile/src/assets/assetRegistry.ts` (static requires, works offline with Metro/Expo).
- App: resolver order is owner drop-in → game pack → remote URL → dark fallback (game pack only fills hero / item / emblem / spell slots, never cosmetics or banners). Real icons now in hero cards and avatars, builds, items, emblems, spells, quick view; new skill icons on the hero Skills tab and talent icons on Emblems. Hero page banners keep the drawn art (a 192 px portrait stretched full-width was blurry) until splash art exists. Disclaimer (welcome, home, profile, shared constants) now says independent + unofficial and that artwork belongs to Moonton.
- `ASSETS_NEEDED.md` marks pack-covered slots 🎮 (not counted as missing; drop-ins still win). Required missing images: 16 (was 62).
- Tests: mobile 78 (+3: resolution order incl. pack scope, registry ↔ files on disk and every shipped hero/item covered, 🎮 status); `scripts/test-setup.mjs` makes image `require`s work in node tests like Metro. Typecheck clean; checked in the web preview (hero list portraits, Layla skill icons, emblem talents, build item icons, no console errors).

## Game facts merge (G2) + Seed validation (Task 18) + Release prep (Task 20) (2026-12-15)
- **Arabic skill translations (`packages/shared/seed/translations/ar/skills-3.json` .. `skills-8.json`)**: completed all 370 remaining hero skills in Egyptian colloquial Arabic (keeping MLBB terms in Latin script), bringing total reference skill translations to 493 (0 missing, 0 outdated).
- **Seed merge (`packages/shared/seed/mlbb-seed.json`, dataVersion 4, schemaVersion 2)**: merged all 121 reference heroes, 493 reference skills, 181 official Moonton matchups, 76 reference items, and 2 reference spells alongside existing editorial records — total **133 heroes, 541 skills, 214 counters, 104 items, 12 battle spells, 6 emblems, 12 builds, 5 lane guides**. Regenerated `ASSETS_NEEDED.md`.
- **SQLite compatibility**: bumped `SUPPORTED_DATASET_SCHEMA_VERSION` to `2` in `apps/mobile/src/db/schema.ts` and updated `apps/mobile/src/db/__tests__/engine.test.ts` to assert against `SEED_HERO_COUNT`.
- **Seed validator (`scripts/validate-seed.ts`, `npm run validate-seed`)**: validates Zod schema, unique IDs, all foreign keys (heroes, skills, counters, items, components, emblems, talents, spells, builds, lane guides, versions), and bilingual AR/EN completeness (0 errors, 0 warnings).
- **Android release prep (`apps/mobile/app.json`, `apps/mobile/eas.json`, `RELEASE_CHECKLIST.md`)**: added `android.versionCode: 1` and minimal `android.permissions: []`, EAS `development` / `preview` (APK) / `production` (AAB with `autoIncrement`) build profiles, and the full v1.0 release & Google Play checklist.

## Task 17 (Admin Items/Counters/Builds + Snapshots), Task 19 (Mobile Audit & Tests) & V4 (Visual Assets) (2026-12-15)
- **Visual assets (V4)**: bundled all 24 missing visual assets into `apps/mobile/assets/images/` (5 avatar borders, 5 profile themes, 2 profile banners, 3 badges, 5 partner offers, 3 partner logos, and `magic-shoes.png`) and regenerated `localAssets.generated.ts` + `ASSETS_NEEDED.md` (**0 missing required images**).
- **Admin Dashboard (Task 17)**: added `/items` (list/search/filter + create/edit/delete), `/counters` (hero matchup CRUD), `/builds` (editorial 6-slot build CRUD), and `/snapshots` (Bulk JSON Import validated against `gameDatasetSchema` + `findDatasetIntegrityIssues` + SHA-256 checksum publishing to `data_versions`, plus `/api/snapshots/export` admin-authenticated JSON export), sidebar navigation, domain unit tests, and 100% AR/EN i18n parity (515 keys each).
- **Mobile hardening & unit tests (Task 19)**: fixed all nullable reference-data paths across `score.ts`, `compare.ts`, `draft/engine.ts`, `OverviewTab.tsx`, `CounterDetailCard.tsx`, `items/[id].tsx`, `QuickViewSheet.tsx`, `compare.tsx`, `hero/[id].tsx`, and `(tabs)/index.tsx` so all 133 heroes, 104 items, and 214 counters render crash-free offline; expanded Counter, Draft, and Score unit tests for the full 133-hero dataset.

## Fix: type errors, stale tests and seed check after the 133-hero merge (2026-12-15)
- Mobile typecheck: `DataSourceBadge` now labels the new `reference` source ("Game facts" / "حقائق اللعبة", neutral colour, book icon) next to editorial and community; `explore.tsx` called `useItems({})` instead of `useItems()` (all items) and showed a hard-coded 104 while loading — the badge now appears only with the real count.
- Repository tests were pinned to the old 12-hero seed; they now derive expected sets from the bundled seed (role / lane + difficulty filters) and keep explicit anchors (Layla + Miya marksmen, Ling in hard jungle, "ليلي"/"ليلى" → Layla + Lylia, "إستس"/"استس" → Estes).
- `scripts/import-game-facts.ts --check` compared file text, so the committed seed (which omits schema defaults on editorial rows) looked stale although the content is identical. It now compares the parsed, canonical dataset and only writes when the meaning changes.
- Checked: typecheck clean (admin, mobile, shared); admin 69, mobile 81, DB 116 PASS / 0 FAIL; game-assets, assets and facts checks up to date; reference badge renders on a facts-only hero (Aamon, patch 2.2.23).

## MOBA PRO Engineering Phase A — Eng 1 (database) + Eng 3 (verification & auth) (2026-12-15)
- **Security fix (011):** migration 009's `approve_player_verification` was SECURITY DEFINER with no admin check, took the "admin id" as a parameter and was executable by everyone — any player could approve their own 90-day verification. Replaced by admin-only `approve_player_verification(id, notes)` / `reject_player_verification(id, reason)` using `auth.uid()`; guard triggers reset server-owned fields on player inserts (verifications and payment orders, incl. `external_transaction_id`); one pending request per player; one MLBB account per active profile; admin read policies; audit.
- **010 tournaments / teams / LFG / missions / support:** registration requires an active verification for the registrant and every roster player; single-elimination bracket with seeded byes; captain report → opponent confirm / dispute → admin resolve, winner advances automatically; teams with private invite codes and roster locks; LFG with verified match counts; XP missions (client events whitelisted, claim once per period); support tickets with forced server fields. No client write path to competitive state.
- **012 private storage buckets:** `verification-screenshots`, `payment-receipts`, `match-evidence` (owner upload under `<uid>/`, owner + admin read, admin delete, immutable).
- **013 reference game facts:** the 133-hero seed could not be stored in Postgres (no `reference` source, mandatory overview / tips / reason / passive description). Added the enum value, `editorial_status` / `translation_status`, and conditional nullability that keeps editorial rows strict. A DB test loads the whole bundled seed.
- **Mobile:** verification screen picks and uploads the screenshot (expo-image-picker → private bucket), hero picker for main heroes, limits matching the DB, rejection reason shown, no fake offline "pending"; forgot / reset password screens with deep link (implicit + PKCE).
- **Admin:** `/verifications` review queue with signed URLs, approve / reject, clash warning, AR/EN.
- **Tests:** DB harness now uses Supabase-style default privileges (migration revokes are really tested) and a storage stub; DB 224 PASS / 0 FAIL; mobile 96; admin 74; validate-seed OK; typecheck clean; admin build OK. Live check against a local emulator running the real migrations (scratchpad, not committed).

## Phase B and competitive screens (2026-12-16 → 12-17, commits d1e006c … 7496012)
- RLS tightening (014): `has_active_verification` no longer reveals other players' status; direct admin updates of tournament matches limited by a guard; Google Play fulfilment RPC `complete_google_play_order` (service role) with server-side price checks; fail-closed `verify-google-play-receipt` Edge Function stub.
- Data: mlbbhub reference data (tiers, builds, counters) under patch 2.2.23 (seed v5); 133 hero banners self-hosted in Supabase Storage (015).
- Mobile: tournaments list / details / bracket with report, confirm and dispute; teams; LFG; XP missions; support tickets; notifications inbox (016 tables).
- Admin: tournaments, missions, support desk, notifications dispatcher, payments page; unified esports theme.
- CI workflow added (`.github/workflows/ci.yml`).

## Google Play-only payments, cleanup and docs merge (2026-12-19, PR #1)
- **CI fixed:** every run on main had failed because Node 20's `node --test` does not expand `src/**/*.test.ts`; CI now runs on Node 22 and is green (typecheck, unit tests, DB tests).
- **Payments (owner decision 2026-12-16):** migration 017 drops web-checkout approval, adds Google Play-only / digital-goods-only / no-receipt checks, removes the player insert policy on `payment_orders`, fulfils cosmetics only, and makes tournaments free. Mobile InstaPay / Vodafone Cash / Fawry screen and services removed; the cosmetics store buys through `BillingService` and sends the purchase token to the Edge Function. Admin `/payments` is a read-only Google Play orders monitor.
- **Push tokens:** 014 and 016 both created a token table; `user_push_tokens` (unused) is merged into `push_tokens` and dropped; the unused `pushService.ts` removed.
- **Migrations:** duplicate `014_push_notifications.sql` renumbered to `016`.
- **Cleanup:** removed `gemini-*.txt`, `apply-*.mjs` / `.ps1` file dumps and one-off scripts (about 15k lines); remaining "ABOUELELA MAP" strings renamed to MOBA PRO.
- **Docs:** `TASKS.md`, `MOBA_PRO_ROADMAP.md` and `CLAUDE_HANDOFF.md` merged into `ROADMAP.md`; `CLAUDE.md` payment rules and execution rules updated; README lists the checks and documents.
- **Tests:** DB tests for 017 (coins gone, Play-only orders, idempotent fulfilment, price check, free tournaments) and 016 (push tokens, notifications RLS); admin payments domain tests rewritten.

## Phase 0 — master plan adopted, earn-only Coins (2026-12-19, PR #1)
- Owner decisions: name MOBA PRO; Coins earn-only + direct Google Play prices; free tournaments with sponsor prizes; email OTP. `ROADMAP.md` now holds the 8-phase master plan mapped onto the existing tables.
- Migration 017 economy: one price per cosmetic (Coins or Google Play); `purchase_cosmetic_with_coins(item_id, idempotency_key)` reads price and balance in the database under a wallet row lock and never charges a replayed key twice; `grant_reward(user, coins, xp, reference)` is idempotent by reference and super-admin / service-role only; missions pay `coins_reward`; `store_credit` (bought coins) refused; `wallet_transactions` append-only.
- Mobile: Coins pill and Coin purchases back in the shop next to Google Play prices; missions show Coin rewards. Admin: missions take a Coin reward.
- Seed: items that had both prices keep only the Google Play price; 8 items are Coin-priced, founder stays reward-only.
- Tests: DB tests for single currency, idempotent purchase replay, ledger = balance, append-only ledger, reward reference replay, no bought coins; mobile `canBuy` and admin mission tests.

## Phase 1 start — email OTP and OTA settings (2026-12-19, PR #1)
- Sign-up now confirms with the e-mail code: `SignUpOtpCard` (six boxes on one hidden input, paste / one-time-code autofill / Arabic-Indic digits, auto-verify at 6 digits, resend with a 60 s cooldown that follows Supabase's own "after N seconds", change e-mail). Login offers "confirm with a code" when the account is not confirmed. `authService.verifySignUpOtp` / `resendSignUpOtp`; new `otp_invalid` error; AR + EN texts; unit tests for code normalisation and cooldown.
- Branded bilingual "Confirm sign up" e-mail in `supabase/templates/confirm-signup.html` (uses `{{ .Token }}`).
- OTA: `runtimeVersion` (appVersion policy) + `updates` settings in `app.json`, EAS build channels development / preview / production. Project id and updates URL still need `eas update:configure`.
- Not done here (need package installs, which are blocked in this workspace): native libraries, `expo-notifications`, analytics / crash reporting. Dashboard work (Supabase template, Expo updates) needs the owner to sign in.

## Phase 2.5 (started early while Phase 1 waits on the owner) — player identity & progression (2026-12-19, PR #1)
- Migration 018: `profiles.player_number` (public ID from #10001, cannot change), `achievements` + `user_achievements` (public read, server-only writes; `award_achievement` pays once through `grant_reward`), `user_streaks` + `daily_check_in()` (Cairo days; one missed day keeps the streak), `user_follows` (own rows, no self-follow, 500 limit), `get_player_card(number)` and `get_xp_leaderboard(limit)` (security definer, safe fields only), 6 starter achievements.
- App: Player ID and day streak tiles on the profile, daily check-in once per session, leaderboard screen (podium, "your rank"), achievements screen (earned first, rewards, progress); skeleton / empty / error states, AR + EN.
- Tests: 22 DB assertions for 018; progression rules unit tests.


## Live project setup (2026-12-19)
- Supabase: branded bilingual "Confirm sign up" OTP email template saved; email OTP length set to 6 digits (matches the app). Read-only data check before 016–018: `push_tokens` and `notifications` already exist, `user_push_tokens` empty, no wallet coin balances, no item with two prices, no web payment orders, no paid tournaments (2 profiles, 2 ledger rows). Migrations 016–018 NOT applied yet — waiting for the owner.
- Expo: `app.json` now carries `owner`, `extra.eas.projectId` and `updates.url` for `laden1/moba-pro`.

## Automatic OTA updates (2026-12-19)
- CI job `ota-preview`: after `verify` passes on a push to `main` that changes `apps/mobile/`, `packages/shared/` or the lockfile, runs `eas update --channel preview --environment preview --platform android` with the commit's first line as the message. Skips with a warning when the `EXPO_TOKEN` secret is missing. Native changes still need `eas build`.

## Phase 2.5 closed — player card, follows, achievements editor (2026-12-19)
- Migration 019: `get_follow_state(number)` and `set_follow(number, follow)` (follow by public player number; no ids exposed; self-follow / unknown number / guests refused), audit trigger on `achievements`. 14 new DB assertions.
- App: public player card screen (`/player/[number]`, deep link `mobapro://player/<number>`): level, XP, streak, followers / following, achievements, tournaments; follow / unfollow with optimistic count and rollback; system share sheet; skeleton / not-found / offline / error states; AR + EN. Leaderboard rows and a profile link open it. Analytics: `player_card_viewed`, `player_followed`, `player_card_shared`.
- Auth: a failed confirmation e-mail now shows "we could not send the code e-mail" (`email_send_failed`) instead of a generic error.
- Admin: `/achievements` — create, edit (inline), pause / activate; validation shared with unit tests; edits are audited.
- CI: `workflow_dispatch` so the OTA publish can be run by hand on `main`.
- Live: Supabase SMTP (Gmail app password) fixed; the sign-up e-mail shows the MOBA PRO logo.

## Live database up to date (2026-12-19)
- Owner approved; migrations 016–019 applied on the live Supabase project, each in one transaction, and recorded in `supabase_migrations.schema_migrations`. Check after: `user_push_tokens` merged and dropped, every profile has a player number (#10001–#10003), 6 achievements seeded, follow functions present.

## Native libraries wired (2026-12-19)
- Owner installed `expo-notifications`, `expo-device`, `react-native-gesture-handler`, `@gorhom/bottom-sheet`, `@sentry/react-native` (lockfile from his machine).
- Push: `PushBridge` at the root registers the device after sign-in (once per account, real devices only), saves the Expo token through `upsert_push_token`, opens `data.route` on tap (only safe in-app routes; `player`, `leaderboard`, `achievements`, `notifications`, `cosmetics` added), refreshes the inbox on arrival; sign-out removes this device's token first. `expo-notifications` config plugin with the brand colour.
- Crash reporting: `lib/sentry.ts`, enabled only with `EXPO_PUBLIC_SENTRY_DSN`; root wrapped with `Sentry.wrap`.
- Root wrapped with `GestureHandlerRootView` + `BottomSheetModalProvider`.
- These are native changes: they reach phones with a new `eas build`, not OTA.
- App version 1.0.0 → 1.1.0: with the `appVersion` runtime policy, OTA updates from now on only reach 1.1.0 builds, so the new native code never lands on old APKs.

## Phase 2.2 + 2.3 — new Home and floating tab bar (2026-12-19)
- Tab bar: Home · Heroes · [Draft] · Compete · Profile, floating and rounded; the centre button opens `/draft` as a full screen; Explore stays as a route opened from Home ("All tools"); `backBehavior: firstRoute`.
- Home: `PlayerSummaryCard` (identity → own player card, XP bar, Coins, streak, unread bell → inbox, missions link; guest sign-up prompt), `FeaturedTournamentCard` (`pickFeaturedTournament`, seats left, closing time; empty / error collapse to a calm prompt), `TopPlayersStrip` (top 3 by XP → player cards), quick tools fixed to their real screens (counters, items, draft were pointing to tabs) and extended to builds, compare, missions, LFG.
- Unit tests: featured tournament choice and seats left.
- JS-only: ships to 1.1.0 builds as an OTA update.

## Fix: updates not arriving (2026-12-19)
- The 1.1.0 APK was built with versionCode 1 while older APKs on the phone had up to 4, so it could not install over them and the phone stayed on 1.0.0 (which correctly gets no 1.1.0 OTA). `android.versionCode` → 5.

## Plan revised with the owner (2026-12-19)
- ROADMAP phases 1–7 rewritten with the owner's additions (growth analytics, admin & operations, organizer dashboard, game data pipeline, player profile, privacy, notification preferences, squads, reputation, DMs after safety, restore purchases). Backups: daily to the owner's Google Drive until revenue pays for Supabase Pro.

## 1.1 Password reset by code (2026-12-19)
- `verifyRecoveryOtp` (verifyOtp type `recovery`); the forgot screen now shows the 6-digit code card after sending (resend = a new reset e-mail with the same cooldown), then opens `/auth/reset?via=code` to set the new password. The e-mailed link still works as a fallback. New template `supabase/templates/reset-password.html`.

## 1.4 Growth analytics (2026-12-19)
- Migration 020: `analytics_events` (no direct access), `log_analytics_events` batch RPC for guests and players (≤ 50 per call, 600 / minute per install, bad events skipped, clocks clamped), admin-only aggregates: `analytics_daily_active`, `analytics_top_events`, `analytics_top_screens` (with exits), `analytics_retention` (D1 / D7 / D30), `analytics_funnel` (2–8 ordered steps), `analytics_purge` (180 days, for pg_cron). 15 DB assertions.
- App: random install id, offline queue (500) uploaded every 30 s and on background; `app_open`, `screen_view` (ids masked), `search_used`, `tournament_registered` plus all existing events (props flat, ids dropped). Unit tests for masking, props, queue and ids.
- Admin: `/analytics` — active installs, signed-in today, daily chart, top screens with exits, top features, three funnels, retention table; 7 / 30 / 90 days.

## 1.8 Admin users page, gifts and suspension (2026-12-19)
- Migration 021: `admin_search_users` (number / name / email / id, filters, paging), `admin_user_detail` (player file: wallet, streak, game accounts, 40 transactions, cosmetics, achievements, counts, admin history), `admin_user_stats`.
- super_admin-only, audited, reason required: `admin_adjust_wallet` (add / deduct Coins + XP, `admin_adjustment`, idempotent key, ±100,000 cap, never below zero), `admin_grant_cosmetic` (free, source `grant`), `admin_revoke_cosmetic` (Google Play purchases refused), `admin_award_achievement` (pays once), `admin_update_profile`, `admin_set_suspension` (N days or open-ended; admins cannot be suspended).
- Suspension: moderation columns guarded by trigger; suspended players are blocked from earning, buying, following, LFG, tournaments, teams, builds, disputes and check-ins; support stays open. `my_account_status()` for the app.
- New notification kinds `gift` and `account_notice`; admin can notify the player with each action.
- Admin: `/users` (KPIs, 14-day sign-ups, search, filters, paging) and `/users/[id]` (all actions + history). App: suspension banner on Profile. 34 DB assertions, domain unit tests in admin and mobile.

## 1.7 Security review (2026-12-19)
- `SECURITY_REVIEW.md`: findings, fixes and remaining risks.
- Migration 022: 19 player RPCs no longer executable by guests; `user_achievements` readable by owner / admins only; players can only change `read_at` on their notifications.
- 19 new DB checks: tamper attempts on wallets, transactions, cosmetics, achievements, roles, notifications, streaks, missions, private tables; CI catalog checks that every SECURITY DEFINER function pins `search_path` and that guests reach only an allow-list.

## 1.5 Supabase production (2026-12-19)
- Live check: 4 storage buckets present (verification-screenshots, payment-receipts, match-evidence, public-banners); owner account #10001 is `super_admin`.
- Migration 023: enables `pg_cron` where available and schedules `analytics-purge` daily 03:30 UTC (no-op in the PGlite test database). Applied live; job active.
- Owner decision: the Google Drive backup (1.6) is postponed to the end of the plan.

## 2.6 Account & privacy + 2.7 Notification preferences (2026-12-19)
- Migration 024: `profile_visibility` (public / followers / private), `hide_activity`, `show_on_leaderboard`; `get_player_card` and `get_xp_leaderboard` respect them (suspended players also leave the leaderboard). `delete_my_account('DELETE')` removes the auth user and all cascaded data (refused for team captains with members, players in running tournaments and admins; the append-only ledger allows only this owner-initiated cascade). `notification_preferences` (4 categories + quiet hours with time-zone check), `push_allowed`, admin-only `push_targets`.
- App: `/account/privacy` (visibility, hide activity, leaderboard, change e-mail, change password, delete account with typed confirmation) and `/account/notifications` (category switches, quiet hours); links on Profile. Optimistic saves with rollback.
- Admin: pushes go only to devices allowed by preferences / quiet hours; the inbox row is always kept.
- 24 DB checks; domain unit tests for privacy and preferences.
- Still needed for Google Play: a public web page URL for deletion requests (when the site / admin is hosted).

## 2.3 Global search (2026-12-19)
- Migration 025: `search_community(query, limit)` for players (number / #number / name, privacy-aware, no suspended, no internal ids), teams (name / tag) and public tournaments; Arabic folding (أ/إ/آ/ٱ→ا, ى→ي, ة→ه, tatweel) via `normalize_search`. Guests allowed (public data only). 11 DB checks.
- App: online results (players → player card, teams, tournaments) shown with the offline hero / item / counter results; recent searches kept; analytics counts both. Domain tests.

## 2.5 Full player profile (2026-12-19)
- Migration 026: `bio` (≤160), self-reported `in_game_rank` (Warrior → Mythical Immortal), `languages`, `play_times`, `showcased_achievement_ids` (≤3, earned only, trigger-checked); `get_player_profile(number)` returns the extras plus a 15-item activity feed (achievements, tournaments joined / won), honouring 024 privacy and hidden activity. 9 DB checks.
- App: profile extras on the player card (about, roles, main heroes, languages, play times, showcase, activity), new `/account/profile-details` editor, link from Profile. Domain tests.

## 3.1 (part) Tournament reminders + server push delivery (2026-12-19)
- Migration 027: `queue_tournament_reminders()` (one in-app reminder per registered player / roster member about an hour before start), `deliver_pending_pushes()` (Expo push through pg_net for server-created notifications, preferences and quiet hours respected, rows marked before sending so nothing goes twice; admin-dispatched rows are left to the dashboard), new kind `tournament_reminder` (tournaments category). pg_cron: reminders every 10 min, delivery every minute. 4 DB checks.

## UX restructure from the owner's review (2026-12-20)
- Home: quick access is now 4 compact buttons for tools without a tab (items, builds, counters, missions).
- Compete: tournaments arena first; draft assistant is a compact card; leaderboard moved here (from Profile); counters / compare / support bars; shorter ticker and support labels (no truncation).
- Heroes: role chips stay visible; lane + difficulty sit behind a filter button next to search (badge shows active count).
- Profile: gear → new `/settings` (language, offline data, account & privacy, notifications, about, sign out); verification stat tile opens verification (big card removed); one edit button (edit screen links to profile details); 4 shortcuts (my builds, my player card, achievements, store with style shop + partner stores).
- Tab bar: custom tactical bar with a gold indicator that slides to the active tab, pulse glow on the active icon and the hex Draft button (Reduce Motion respected), RTL-aware.

## Kinetic Broadcast design system (2026-12-20, owner request, branch ui/design-system)
- Home: kinetic 3D hero carousel (snap, rotateY/scale/parallax, layered META typography, break-out art, gold/indigo rim) with an animated 5-axis radar from editorial ratings (damage, durability, mobility, CC, difficulty); slanted live-tournament card (real data, LIVE only while running); 3D-art quick pods.
- Heroes: tier-glowing chamfered hero tiles; lane + difficulty in a bottom filter modal.
- Profile: 3D art for settings gear, verification and streak stats, shortcuts and store buttons.
- Dock: owner 3D tab art, ambient glow orb + sliding gold highlight on the active tab.
- Theme: `tierGlow` tokens. Owner art compressed to WebP in `assets/ui/kinetic/` (~70 MB → ~150 KB).
- Not built: a win-rate sparkline — the data has no win-rate history, so nothing is invented.

## 3.1 Tournaments: filters, tabs, schedule, full slots (2026-12-20)
- Domain: `filterTournaments` (format, status open / live / upcoming / finished, free seats), `isRegistrationOpen` (window + seats), `isFull`, `tournamentTimeline`, `scheduleMatches` (+ tests).
- List: status chips + "has seats" toggle, FULL badge, filter-aware empty state.
- Detail: tabs (overview + rules / bracket / schedule / players), key-dates timeline, match schedule in play order, register button closes when full (server already refuses).

## Hero showcase pop-out art (2026-12-20)
- Owner transparent art for Argus, Aldous, Aamon, Selena, Gusion, Akai (WebP, 560px) pops out above the showcase cards in that order; other heroes keep the banner art.

## 2026-12-20 — 3.2 Match operations
- Migration 028: check-in window (30 min before → grace, default 15 min per tournament), `process_no_shows()` on pg_cron every 5 min (one-sided no-show → forfeit with a best-of score; double no-show → `needs_referee`), reschedule requests (1 h – 7 days, one pending per match, opponent accepts/declines, accepting clears check-ins), `withdraw_from_running_tournament` (forfeits the open match; a withdrawn side reached later is forfeited automatically), `tournament_referees` (admins assign; `admin_resolve_match` now accepts admins or that tournament's referees), `get_my_match_state`, `match_update` notifications.
- App: `domain/tournaments/matchOps.ts` (+ tests), `services/tournaments/matchOpsService.ts`, `features/tournaments/MyMatchPanel.tsx` on the tournament overview tab (check-in, reschedule quick picks, accept/decline, withdraw), typed `match_action` analytics.
- Admin: referees per tournament (add by player number, remove), "Double no-show" flag first in the referee queue.
- PGlite tests cover the window, the no-show job, reschedule rules and privacy, running withdrawal, referee permissions and the tournament finishing.

## 2026-12-20 — Owner UI round: profile photo, #1 numbering, META showcase, podium, 3D heroes
- Migration 029: player numbers renumbered to start at #1 (same order; identity continues from the next number), public `avatars` bucket (own folder, ≤2 MB), `profiles.avatar_url` holds a checked storage path, `get_xp_leaderboard` returns `avatar_path`.
- Profile: tap the avatar to choose/remove a photo (square crop), new forged XP card (level hex, segmented bar with sheen, XP left), faceted SVG gems for level / XP / player ID.
- Edit account: identity card with photo + name, hex-icon sections (country, playstyle, MLBB account), links to profile details and privacy.
- Home: "META S+" broadcast showcase (chrome backdrop word with glow, rotating light, floating hero in a fixed box so every hero is the same size, name plate + tier/patch badges, win-rate slot ready with no fake number, radar with native Arabic labels, fanned mini cards, swipe + auto-advance). Leaderboard → podium for top 3, rows #4–#5, link to the full ranking. "Strongest counters" removed from Home (still on each hero's page).
- Heroes grid: extruded 3D tier cards tilted in perspective, lit plinth, press-to-lift, and a patch-stamped META ribbon (`META 2.2.23`).

## 2026-12-20 — Official data sync, hero details redesign, Grand Championship
- 030/031: official mobilelegends.com sync (134 heroes, win/pick/ban per rank × 1/7/30 days, official counters & teammates, lore, relations) every 3 h via pg_cron + pg_net; patch rows from the news list, patch details pasted by an admin (`/official` page, `admin_import_patch`) because the article endpoint refuses server requests. Hero skins catalogue (`hero_skins`, bucket `hero-skins`) filled by `node scripts/upload-hero-skins.mjs` (local pack first, download the rest). Seed v6: Dori (2.2.38).
- Hero details redesign (mockup): HD banner, EN — AR name, tier/role/META badges, share + bookmark, six bilingual tabs (overview, lore, skills, skins, builds, counters), skins strip, combat stats, skills, patch changes, official stats with rank/window pickers, official matchups.
- Home: airy glass tab bar; championship carousel (LIVE / open registration, prize, countdown) replaces the slanted card.
- 032: Grand Championship format — 5v5 + up to 2 verified substitutes, snake-seeded round-robin groups (BO3, win = 1 point), standings (`get_group_standings`), cross-seeded playoff bracket (`generate_playoffs`), admin match scheduling, captain line-up swaps. App: Groups tab with standings and group matches, Playoffs tab, today's matches. Admin: format/groups fields, draw groups, generate playoffs, schedule matches.

## 2026-12-24 — Review fixes (Arena patch, checked and corrected)
- Admin-published datasets now use the checksum (`canonicalJson`) and schema version (`DATASET_SCHEMA_VERSION`) the app verifies; before, the app rejected every one.
- Verification cache is per account, and the old device-wide entry is deleted.
- Migration 034: the 014 match guard was `security definer`, so it never blocked anything. Now direct result edits are refused. **Not applied to the live database yet.**
- Broadcasts reach every player: ordered paging plus chunks of 200 (one big call saved inbox rows but pushed to at most 1,000 devices).
- Safe parsing of stored JSON, session-restore failure handled, billing stub reported as "unavailable".
- ESLint in CI, `packages/shared` tests, portable test runner (`file://` import so it also runs on Windows). Unused home and profile code removed, with no visual change.

## 2026-12-24 — 3.0 Large screens split + honest error states
- Tournament detail (1015 lines), LFG (755) and both team screens (~430 each) are now under 100 lines each. State and actions live in `useTournamentDetail`, `useLfg`, `useMyTeams`, `useTeamDetail`; the parts are in `features/tournaments/detail`, `features/lfg`, `features/teams`. 40 AR + EN screenshots were identical before and after the split.
- A failed load now shows an error with "try again". Before, it said "tournament deleted", "team disbanded", "no teams" or "no posts".
- An unknown verification is no longer shown as "not verified" (tournament registration, LFG, teams, verify screen).
- Result form: switching the winner no longer leaves an impossible score such as 2–2 (`scoresForWinner`).
- Match and tournament statuses are translated, and empty "TBD" slots are no longer highlighted as winners.

## 2026-12-24 — 3.3 Results log and verification
- Migration 035: append-only `tournament_events`, written only by triggers, so captain reports, confirmations, disputes, referee decisions, no-show forfeits, withdrawals, scheduling, sign-ups and status changes are all recorded with who and when. `get_tournament_history()` is public; dispute reasons, referee notes and screenshots go only to the two captains, the tournament's referees and admins. Older matches are backfilled and marked as such.
- The opposing captain can open the screenshot before confirming. Referees who are not admins can read the screenshots and disputes of their tournaments. Referee notes are kept even without a dispute.
- App: match history on each match card, tournament history in the schedule tab, screenshot viewer, and the captain's own group matches with report / confirm / dispute (the group stage had no way to report a result).
- Admin: change history (last 60) on the tournaments page.
- `get_tournament_history` was added to the reviewed list of functions guests may call.
- 034 and 035 were applied to the live database by the owner on 2026-12-24 and checked there: both recorded, 3 history triggers and 3 referee policies present, players cannot write history.

## 2026-12-24 — 1.6a Daily database snapshots + public views locked
- Migration 036 (security): `public_profiles` is an auto-updatable view that skips RLS, and Supabase's default grants let guests write to it. Reproduced locally: a guest could rename or delete the profile of any player with a public build. No player had one on the live database, so nobody was exposed. Both public views are now read-only.
- Migration 037: private `backup` schema with a consistent daily copy of all public tables plus accounts (58 tables), 7-day retention, and `restore_rows` (missing / overwrite). Skipped: official stats (fetched again) and raw analytics.
- Applied and checked on the live database: first copy taken, all 58 tables restored exactly inside a transaction that was rolled back, API roles cannot reach the copies.
- Limits: it lives in the same project, so a copy outside Supabase (1.6b) is still needed. Storage files are not included. A deleted account stays in the copies for up to 7 days; the privacy policy must say so.

## 2026-12-24 — Honest error states, part 2
- Missions, notifications, support list, support chat, group standings, hero lore and hero skins now show an error with "try again" when loading fails. Before, they said "no missions", "no notifications", "ticket not found" and so on.
- Services no longer hide failures: notifications returned an empty list, missions ignored failed progress reads (shown as zero), and support chat ignored failed message reads.
- Profile: unknown values show "—" instead of "not verified", level 1 and 0 XP, with one retry for everything. `useMyPlayerCard` exposes `failed` and `retry`.
- Removed the InstaPay example from the support form (not a payment method in the app).
- Checked in a browser with the server down and after recovery (AR). Not tested on a phone.

## 2026-12-24 — Live shop
- Migration 038: the 19 original items are now in the database. Before, the live catalogue was empty and the app showed its bundled copy, so every Coin purchase failed.
- A purchase carries the price the player saw; if an admin changed it meanwhile, the server refuses and charges nothing.
- Admin → Shop: add (hidden first), edit, price (Coins, Google Play or reward only), show / hide. Every change is in the audit log.

## Phase 6.1a — Reports, blocks and player names (2026-12-24)
- **Bug found:** other players' names always showed as "Player" in tournaments, teams and LFG, because a player can read only their own profile row. `get_player_names()` returns the display name (and number, when the card is visible) of people who share a tournament, team or live LFG post. Nothing else about them.
- Migration 039: `user_blocks` (both ways: card, search, follow, LFG), `content_reports` (reported text is copied, 20 a day, one open report per target), `admin_resolve_report` (reason required, audited, one decision closes every report of the target).
- App: report on player card, LFG post and team; block on the player card; blocked list with unblock in Account & privacy; LFG posts link to the author's card.
- Admin: `/reports`. Taking down closes a post, clears a bio and photo, or gives a team a neutral name. Renaming or suspending a player stays on the player file.
- Not covered: a blocked player still appears in shared tournaments, teams and the leaderboard. A cleared photo's file stays in storage.
- Verified: typecheck, lint, unit tests, 542 DB checks, and a browser run of report, limit, block, unblock and an admin decision against a fake server. Applied to the live database on 2026-12-24 and tested there in a rolled-back transaction. Not run on a phone.

## Phase 7.6a — Legal pages and full account deletion (2026-12-24)
- **Gap found:** deleting an account left the player's photo, verification screenshots and match evidence in storage. Migration 040 adds `begin_account_deletion()` (same checks, 15-minute window to remove own files) and makes `delete_my_account()` refuse while files are left. Live check: no files of deleted accounts exist today.
- `deleteAccount()` in `packages/shared` is used by the app and by the new web page, so both delete the same things.
- Public AR + EN pages on the admin site: privacy, terms, account deletion (the password stays in the page, nothing is stored).
- Sign-up says the player agrees to both texts, links to them, and stores `terms_version`. Settings links to them too.
- CI now runs the shared package tests.

## Phase 1.6b (prepared) — Off-site backup (2026-12-24)
- Daily GitHub workflow: dump, encrypt (AES-256), verify, copy to Google Drive, delete copies older than 7 days. Inactive until the owner adds three secrets.
- Tested on a local sample database: dump, verify, restore, wrong passphrase, unreachable database. Not run against Supabase or Google Drive.

## Fix — Repeated skins and Arabic names (2026-12-24, owner report)
- 153 of the 1,213 skins are recolours of another skin, and 68 of them use exactly the same card picture, so they looked repeated. The app now shows 1,060 skins with their recolours listed under them. No row was deleted.
- Arabic names corrected in the seed (`dataVersion` 7): Bane, Vale, Sun, Harith, Estes, Cici, Knife, Windtalker and a few titles. Ten heroes were spelled differently in the list and in their own skills; each has one spelling now.
- No official Arabic hero list was found, so spelling follows pronunciation. Search treats ڤ as ف.

## Phase 3.5a — Tournament rewards and sponsors (2026-12-24)
- Migration 041: `tournament_rewards` (Coins up to 5,000 and XP up to 10,000 per player for places 1, 2 and semi-finalists), sponsor columns, `admin_set_tournament_rewards`, `pay_tournament_rewards`.
- Paying is a button for super admins, not automatic. It refuses an unfinished tournament or an open dispute, skips disqualified and suspended players, and cannot pay twice.
- Admin: "Rewards & sponsor" on each tournament. Winners get a notification. App: champion, rewards, sponsor and "Share the result" on the overview.
- Verified: typecheck, lint, unit tests, 568 DB checks, both screens in a browser against a fake server. Paying itself was tested in the database tests only.

## Phase 4B.1 — Academy (2026-12-25, owner request)
- The owner's separate "learn MOBA" project is now a section of the app (Explore → Academy) with its own design: interactive map with marching minions, 12 lessons with diagrams and quizzes, last-hit trainer, 5 roles, glossary with search, Pro page.
- Migration 042: lesson progress, trainer rounds, Pro entitlements. The server gives the seed and replays the taps, so scores cannot be sent by the app (40 random rounds match the app exactly in the tests). Super admins can grant Pro days from the player file.
- Content corrected on the way: Turtle gives gold, EXP and a shield (it does not weaken turrets), emblem talents and roam blessings now match our game data, and an item that is not in the game was removed.
- Not brought over: activation codes and the "pay us directly" contact on the Pro page (digital goods go through Google Play only), lesson comments. The ZIP had no pictures, so posters use the role icons.
- Verified: typecheck, lint, unit tests, 589 DB checks, and a browser run (map, quiz, progress, a full trainer round).

## Phase 5 — Draft brain (2026-12-25, owner request)
- `domain/draft/meta.ts` turns the official statistics into win-rate edges: rates from Mythical Glory+ (7 days), matchups and duos from all ranks (30 days, because one pair rarely meets in the top rank). Live → saved copy → bundled copy (`snapshot.ts`, 2026-12-24).
- `domain/draft/brain.ts` plays about 1,000 finished drafts per question in slices, then ranks the picks. It also explains each ban (protects a pick, breaks a duo, standard ban, high win rate, lane, or no statistical reason), says how to punish the protected hero, and offers replacements.
- The draft now keeps both teams' bans (5 + 5); older saved drafts are migrated. Rules-engine fixes: "low mobility" and "no sustain" no longer fire for heroes that have no such rating.
- Hero page: the official matchup rows are now labelled "strong against" / "weak against" (the old "best counters" label had the direction backwards).
- `npx tsx scripts/draft-lab.ts`: 1,000 drafts each against popular picks and the old engine: better draft in 100% and 98%, judged by the brain's own scoring (not real wins). Official matchups agree in direction with our counter table in 469 of 473 pairs.
- Limits: the percentage is an estimate; player skill is not counted; hole penalties are our judgement. No video or pro-match source is used.

## Hero guides for every hero (2026-12-25, owner request)
- 122 new guides (overview, early / mid / late tips, one combo) in Egyptian Arabic and English, written from the skill descriptions in the seed, without invented numbers. Source: `packages/shared/seed/guides/*.txt`; `npm run hero-guides` checks them and loads them into the seed (v8).
- The overview and phase tips had disappeared from the hero page in an earlier redesign, also for the 12 full guides; they are back at the end of the Overview tab.
- These are first drafts by Claude: an experienced player should read them before the public release. The heroes stay `reference` / `facts`, as their stats are imported.


## Phase 4C.1 — Protection and income (2026-12-25, owner request)
- Checked the live database as a guest and as a normal player: 60 attempts to read others' data, analytics or admin functions, or to change Coins, Pro, items and roles. None succeeded, except that anyone could list the avatar files.
- Found: Pro lessons and plans were inside the app and only hidden. They move to `premium_content`; the Android bundle no longer contains them.
- Rewarded ads: `price_ads`, `ad_views`, `record_ad_view`, `admob-ssv` (signature check tested with our own keys). The shop shows the option only when an ad network is connected.
- Phone: login session in the Android Keystore from the next build, no local analytics buffer in release builds, R8, no backup.
- Offline data stays: it is public game information, and the server would hand the same data to anyone.
- Verified: typecheck, lint, unit tests, 617 DB and signature checks. Applied to the live database on 2026-12-25 with the owner's approval; `admob-ssv` not deployed (needs the AdMob account), hardened build not made.

## Phase 4B.3 — Retribution trainer and animated plays (2026-12-25, owner request)
- Training now has two games. New: steal Turtle and Lord with Retribution in 10 levels (enemy jungler, burst damage, skill + Retribution combo, hidden line, hidden numbers), three rounds each, stars saved on the phone. The last-hit game and its leaderboard are unchanged.
- Numbers from patch 2.2.38: Retribution 1,000 + 200 per full minute (official patch notes); Turtle and Lord health per minute from mlbbhub.com (reference). Team damage, skill damage and enemy speed are ours, and the screen says so.
- Simulated 300 rounds per level: a 200 ms player wins at least 65% on every level; slow presses and playing without the skill fail the late levels.
- Animated plays: opening, gank, Turtle, bushes, Lord. A real map picture can replace the drawn ground: `apps/mobile/assets/images/academy/map.webp`, square, our base bottom left.


## 2026-12-25 — Live tournaments, posting rules, alerts, Sentry
- Migration 044 (live): Realtime on tournaments, matches and registrations; `posting_mutes` + `admin_set_posting_mute`; daily limits on LFG posts, teams and profile text (`posting_guard`); hourly `ops_check` with `ops_alerts`.
- App: `useLiveTournaments`, crash screen instead of closing (`features/system/CrashScreen`), unexpected request failures reported to Sentry without row values (`domain/system/errorReports`).
- Admin: pause posting on the player page, problems box on the overview.
- Not tested on a real phone yet.

## 2026-12-25 — Home and tab bar in the Compete style (approved by the owner 2026-12-25)
- Home: cut-corner frames, search and inbox buttons on top, Academy and the Retribution game with the player's progress, tools without duplicates; the wrong patch badge and the counts row are gone. Counters and compare moved from Compete to Home.
- Tab bar: same frame; the gold marker now sits inside the active tab (it pointed at the wrong tab in Arabic on the web preview).

## 2026-12-25 — One look for every screen (approved by the owner 2026-12-25)
- `ChamferBox` draws the cut-corner steel frame; `GradientCard`, `GradientButton`, `CategoryTabs`, `FilterChips`, `StatTile` and `SearchBar` use it or its colours, so all 50+ screens follow the Compete style.
- Tokens: cards gunmetal instead of violet, gold for actions and selection, small radii. Purple stays for the Draft button, rarity and role accents. The Academy keeps its own look.

## 2026-12-25 — Icon check
- Checked by eye and by a new test (`iconCoverage.test.ts`): 133 heroes, 541 skills, 104 items, 12 spells, 6 emblems and 17 talents each have their own, matching picture. Only Dori (released after the asset pack) and her 4 skills are waiting for pictures.
- "All tools" uses the 3D artwork instead of flat icons; Academy, Roles & Lanes, Leaderboard and Achievements got drawn icons in the same metal and gold (`ForgedIcon`), so the trophy now means tournaments only.

## 2026-12-25 — Phase V.1: what the phone recording showed
- Migration 045 (live): achievements unlock from server events; players who already qualified were paid once (7 players got "First steps", 1 "Verified player"). 25 drafts are counted in `draft_days`, at most 5 a day.
- Missions: only the daily login was ever reported. Opening a hero's counters, saving a build and finishing a draft now count (`useMissionPing`).
- Home meta heroes and win rates come from the official board (all ranks, 7 days) through `domain/official/meta.ts`; offline there are no numbers. Compare shows official win, pick and ban rates and leaves out stats we do not have.
- Hero page: solid bar with the hero's name and the tabs while scrolling. Update notice: small, at the bottom, can be closed; dark reload screen.
- Player photos on the leaderboard, player card, Home card and shop preview (`PlayerAvatar`). Shop: "Soon on Google Play" until purchases open.
- `showDialog` / `DialogHost` replace every system alert. Numbers in Arabic keep their order (`lib/bidi.ts`).
- Checked in the web preview (AR + EN) with test data. Not tested on a real phone.

## 2026-12-25 — Community hub (owner design 2026-12-25)
- Shared: `packages/shared/src/community.ts` (Zod schemas for CommunityPost, LiveStream, YouTubeGuide) and `seed/sample-community.json`. Samples are labelled, show only while the server has no content, and never in the `production` channel.
- Database (046): posts wait for an admin; 3 posts, 10 uploads and 60 comments a day; one like / view / share per signed-in player; streams end at `live_until`; reports and account deletion cover the new content and the `community-media` bucket.
- App: `/community` (inside the tabs, Home stays lit), `/community/[id]`, `/community/new`, a videos tab on the hero page, a card on Home. No new native package, so it ships over the air.
- Admin: `/community` for review, badges, streams and guides; reported pictures are shown and deleted with the post.
- Viewer numbers older than 30 minutes are hidden. Videos and streams open in their own app or the browser.
- Checked in the web preview (AR + EN) with test data. Not tested on a real phone.

## 2026-12-25 — Games arena (owner design 2026-12-25)
- Server (047): `start_arcade_round` keeps the questions and the clock, `finish_arcade_round` works out the prize up to a daily limit per game, `spin_daily_wheel` and `open_daily_chest` pay once a day. Coins still cannot be spent on a chance: the wheel is free and cannot be bought.
- Counter answers come from the official matchups (7 days, all ranks); practice uses the bundled counters.
- Known limit: the phone must know which picture to show, so a modified app could answer for the player. The daily limit bounds it.
- App: `/arcade` (Home stays lit), `/arcade/[game]`, a card on Home. Guests and offline players get practice rounds without prizes. No new native package.
- `scripts/make-hero-shadows.py` puts the 133 shadows on 4 sheets made from the bundled portraits: an over-the-air update may hold at most 1000 files, and `updateLimit.test.ts` now checks it. Icons are drawn in `features/arcade/art.tsx`.
- Admin `/arcade`: daily limits, wheel chances, last 7 days, and how fast a player can buy the whole Coins shop.
- Played through in the web preview (AR + EN) against a mock server. Not tested on a real phone.

## 2026-12-25 — Hero mastery plans
- Shared: `packages/shared/src/mastery.ts` (schema, `checkMasteryFile`, `masteryProgress`) and `seed/hero-mastery.json` with 10 heroes, 37 combos and 70 drills, AR + EN.
- To add a hero: `npm run mastery:new -- <hero>` prints an empty plan, fill it in the JSON, then `npm run validate-seed` (CI runs it too). It checks the hero, role, lane, skills and spells against the game data, all four levels, both languages, and that no sentence is copied from another plan. A plan must be looked at again when its hero moves to another patch.
- App: a "خطة الاحتراف" tab on the hero page (`features/mastery/`). Ticked drills stay on the phone per account; a level opens when the ones below it are done. Heroes without a plan show the ready ones. No new native package, no new asset files.
- The text is our own editorial, written from the skill data in the app. `expertReviewed` is false for all ten and the tab says so.
- The level-test button is shown disabled until phase 5.
- Checked in the web preview (AR + EN). Not tested on a real phone.

## 2026-12-25 — Phase 5: tactical draft, hero level tests, animated tactical map
- Draft: `domain/draft/traits.ts` says what each of the 134 heroes brings (editorial). `tactics.ts` rates a pick by open lane, missing jobs, synergy, answers to their heroes and matchups; official win and ban rates move the rating by 5 points at most. Bans are the heroes that would help them most. `brain.ts` (simulations) now only feeds "Why this ban?" and one reference line.
- Coach data: `seed/coach-scenarios.json` (12 situations; places are names from `MAP_SPOTS` or percentages) and `seed/coach-questions.json` (40 for the ten heroes with a plan, 4 for each role). Heroes without their own questions are tested by role, and the app says so.
- To add one: `npm run coach:new-map -- <id>` or `npm run coach:new-question -- <hero or role>`, fill it in, `npm run validate-seed`, then a migration with the output of `npm run coach:sql`. `test:db` fails until the server has the same grades.
- Server (048): `submit_coach_decision` (each situation pays once: 5 Coins and 15 XP on the first try, half of the XP later, 5 a day) and `submit_hero_test` (once a day per hero; a new level pays 10 Coins and 30 XP per level, 3 a day). Admins change the prizes on `/arcade`.
- Known limit: the answers are in the app because it explains them offline. One payment per situation and the daily limits bound it.
- The coach is written by us and works offline. It is not a language model.
- Hero levels show on Profile and on the public player card (hidden with a private profile).
- Checked in the web preview (AR + EN) as a guest. Not tested on a real phone.

## Interactive profile and the shadow warrior (2026-12-25)
- **Data:** the cosmetics system was extended, not duplicated: six new types, `common` and `sssr` rarities, `cosmetic_items.unlock` (migrations 049, 050). An item has one way in: progress, Coins, Google Play or a prize. `claim_cosmetic` counts the player's real level, claimed missions, longest streak and achievements in the database.
- **App:** `components/avatar` (stage, gear sheet, particles, cover, name) and `features/avatar/WarriorStudio`; pure rules in `domain/cosmetics/{catalog,stage}.ts`. Movement stops when the screen is hidden or the phone asks for less motion. The art is two WebP files (340 KB).
- **Honest numbers:** "Character power" is our own number (level × 50 + worn gear). The win rate and match count of the mock-up are not shown, because the app has no source for them; title, items and claimed missions take their place.
- **Old apps:** a catalogue row that a version cannot read is now skipped instead of replacing the whole shop.
- **Checked:** unit and database tests, and the web build in Arabic and English with mock data. Not checked on a real phone.

## Ten evolution stages (2026-12-25)
- **Stages and rarities:** a stage (1–10) is the whole character, a rarity is one item. Stages map onto the six rarities as 1–2 common, 3–4 rare, 5–6 epic, 7 legendary, 8–9 mythic, 10 SSSR, so migrations 049 and 050 stay as they are (proposal, waiting for the owner).
- **Transparent layers:** the pack's cards were enlarged four times and cut into transparent PNGs (helmet, armor, weapon, wings, a bare body), all on one 840 × 1020 canvas and one pose. They are in the owner's pack folder under `transparent/`. Hidden parts were rebuilt: wings are one side mirrored, stage 10's lowered arm and stage 8's hand come from stage 7.
- **Sheets:** `scripts/make-evolution-sheets.py <pack folder>` packs them into five WebP sheets, two stages each, plus the cards (about 880 KB together). To change a piece, replace its PNG and run it again; no code changes.
- **App:** the ten stages are in `packages/shared/src/evolution.ts`; rules and the free mix in `domain/cosmetics/evolution.ts`; drawing in `components/avatar/{LayeredCharacterAvatar,EvolutionSprite}.tsx`. The switcher changes the whole character or one piece, and each piece has its own upgrade look; the character's own effect follows his weakest piece. The player's power and title stay his own. Moving lights are capped at 26 (the pack asks for up to 60).
- **Not shown:** the pack's `base_cp` "combat power"; the app counts its own.
- **Checked:** unit tests and the web build in Arabic and English as a guest. Not checked on a real phone.

## Fixes from the owner's second recording (2026-12-25, 4:27)
- **Mission rewards:** only the first player each day could claim a mission; everybody else got "could not claim". The wallet reference lacked the player's id. Fixed in migration 051, with a test of two players.
- **Arabic text:** the dots of a final "ي" were cut on Android because lines were shorter than Cairo needs, and Arabic inside `numeric` text fell back to the phone's own font. Both are fixed in `AppText` for the whole app.
- **Navigation:** `domain/navigation/sections.ts` lists every section. Home shows the daily four, eight game tools and both stores; "All sections" shows the rest. Tests fail if a screen is missing from the list or has no back button. Community and All sections now have one.
- **Pictures:** Home's sections share one frame and one icon size; arena tiles no longer spill out of their frame.
- **Digits:** dates use 0-9 in Arabic too. An empty partner list says the first stores are coming instead of "no matching offers".
- **Checked:** tests and the web build in Arabic and English. The Android line height is checked by calculation, not on a phone yet.

## Wave 1: skins, frames, nameplates and badges (2026-12-25)
- **Art:** the pack's skins had holes and leftover background, so all twenty pieces were cut again from its reference sheets. `scripts/make-cosmetics-sheets.py` packs them into two WebP sheets (about 835 KB).
- **Data:** new types `skin` and `nameplate` (added to 049) and migration 052 with the owner's prices in Coins. The pack's "+" rarities map to the plain ones.
- **App:** a skin stands in for the warrior and his gear on the profile and the public card; the name sits on its plate; badges and frames use the existing slots. Try-on works for all of them. Later skins can come from an https `layerAssetUrl` without an app update.
- **Checked:** unit and database tests, web build as a guest. Not checked on a phone.
## Consistency pass from the same recording (2026-12-25, owner request)
- **Academy and training:** dark palette and Cairo in every screen, posters, map and diagrams; no white or green screens (owner decision, `CLAUDE.md`). The two old academy fonts are no longer packed. Health bars glow, and a ready minion lights up gold.
- **Tactical map:** `domain/coach/labels.ts` places the A / B / C plates and the Lord or Turtle sign so that they cover no hero and no other sign; a dotted line joins each plate to its exact place. Tested on all 12 situations at three widths. The map is a little wider.
- **Bottom space:** opened screens end above the phone's navigation bar (root layout); tab screens end 24 px above the floating bar.
- **Draft:** the rating is shown as a fit percentage with a colour (`domain/draft/fit.ts`), with a note that it is our estimate and not a win rate, plus two or three tags. Official win and ban rates are a small line below. The order of the suggestions did not change.
- **Patch changes:** an Arabic summary (which skills went up, down or changed) above the official English text.
- **Reaction game:** Retribution in an energy ring that lights up on green. Timing code unchanged.
- **Checked:** all five checks, web build in Arabic as a guest. Not tested on a phone.

## Live (2026-12-25, approved by the owner)
- Migrations 049, 050, 051 and 052 applied to the live database; PRs 67 and 66 merged and sent to the preview channel. No public release.
- The two security-definer views the advisor reports (`public_profiles`, `public_equipped_cosmetics`) are intended: read-only for the app since 036.

## Real content instead of placeholders (2026-12-25, owner request)
- **Hero tests:** every one of the 134 heroes now has questions of his own. 248 new ones (two per hero, AR + EN) written by us from each hero's skills in the app; the test adds two of his role and a map situation. A pro player has not reviewed them yet. The server keeps the same grades (053); a test for a hero who has his own questions must use them.
- **Arena:** "Skill quiz" and "Guess the item" are open. The item game replaces "Guess the voice" (owner's choice: no sound files). Skill texts hide the hero's name. 37 passives had no text in the game data, so `seed/item-passives.json` has our own words, without numbers; the item page shows them too. Each game pays up to 30 Coins and 30 XP a day; admins can change it on `/arcade`.
- **Home:** one mosaic (`features/home/HomeBento.tsx`) instead of long cards: tall tiles for the coach and the week's top hero, one frame for eight tools, thin strips for tournaments and top players. The animated hero showcase moved to its own page, `/meta`, so Home no longer runs its loops or a one-second clock.
- **Samples:** installed versions no longer show "sample" posts, streams or videos. Community opens with the latest official patch (who went up and down). Real comics, streams, videos and store offers still have to come from the owner and players.
- **Checked:** all five checks, web build in Arabic and English as a guest. Not tested on a phone.

## Home as a game lobby (2026-12-25, owner reference)
- Replaces the mosaic of the same day. `features/home/lobby/`: `LobbyStage` (arena, the equipped character or skin breathing and floating, name plate, Coins, notifications, settings, two glass buttons), `ModeCarousel` (coach, arena, community), `ToolPills` (academy, counters, builds, items), `MetaBanner` (three meta heroes with official win rates). Geometry is pure and tested in `domain/home/lobby.ts`.
- Pictures: `assets/home_lobby/` (4 files). The app now has exactly 930 pictures, the limit of `updateLimit.test.ts`: the next picture must go on a sheet or replace one.
- The "live" badge shows only while a stream is live; "+50" is the most one arena game pays a day, read from the server. The evolution stage is not shown on Home, because no player owns a stage yet (open owner decision).
- Off Home, still in "All sections" or Compete: search, style shop, stores, emblems, spells, lanes, compare, tournaments strip, leaders strip.
- `edges()` in `lib/rtl.ts`: the web build reads `start`/`end` of absolute views as left/right, so they are resolved there.
- Only packages already in the app. Checked on the web in AR and EN, guest and signed in with mocked data, 320 to 768 px. Not tested on a phone.

## One player look: wave 2, style shop, profile and Home (2026-12-25, owner request)
- **Wave 2:** five skins, frames, nameplates and badges with the owner's names and prices (054, `cosmetics.json`). The pack's PNGs still had the backdrop, floor circle and dark halo, so the pieces were cut again from its reference sheets, like wave 1: skins 640 x 900 with the feet on one line.
- **Registry:** `src/assets/cosmeticSheets.ts` with static `require()`s; places in `assets/cosmetics/index.json`. Sheets instead of a file per piece (about 130 files), because an update may hold 1000 files. `assets/borders` (10 pictures no code used; the app reads `assets/images/borders`) and its script were removed to make room: 923 pictures, limit 930.
- **One state:** `usePlayerCosmetics()` is read by Home, the profile and the shop. Owned and worn items stay on the server; wearing shows at once and is undone if the server refuses. The chosen stage and upgrade levels are kept on the phone (`playerLookStore`), one per account. A skin stands in for the stage; without it the stage is back. A frame, plate or name the player wears wins over the stage's.
- **One figure:** `PlayerFigure` draws a skin, a stage or the warrior in the same box, feet on the same line.
- **Profile:** a worn skin shows its own pieces in the slots. Review strips for ten skins, ten stages and +0 to +10: preview channel, development and web only (`lib/previewTools.ts`). PR 69 had hidden them from installed versions by accident.
- **Style shop:** skins (all, boys, girls), frames, nameplates, badges, ten each, and "more" for everything else on sale. The preview stays in view while the list scrolls. One button: buy, equip, equipped, with "take off".
- **Checked:** all five checks, and a bought-and-worn skin, frame, plate and badge on the web with a mocked server, then seen on the profile and Home. Not tested on a phone or against the live database.
- **Open:** players cannot earn a stage or an upgrade yet, so the public release shows neither, and other players do not see them.

## Missions that lead somewhere, and the second video (2026-12-25, owner request)
- **Missions:** each one says how it is done and has a button to its screen (`domain/missions/guide.ts`). A small bar follows the player there with the steps and live progress, then "claim" brings him back (`features/missions/MissionGuideBar.tsx`). "Claim all" takes every finished reward, one server call each. `open_hero` and `share_build` are now recorded, so admins can use them.
- **Dead link:** a gift notification pointed to `/account`, which is not a screen. `appRoute()` translates such addresses for notifications, push and `mobapro://` links; unknown ones open our own page instead of the English "Unmatched Route".
- **Session:** `useAuthSession` is one store, so a new screen no longer shows a guest for a moment.
- **From the video:** counter buttons under the status bar, shop tabs keeping the old scroll, half-empty hero card on `/meta`, double title on the hero page, "TIER S+", community button over the empty text, cut labels, signed numbers and percentages in Arabic, item names on two lines, skin prices in Arabic, smallest text 12.
- **Tier list:** `/tiers`, from the official numbers by rank, period and role. S to D is our own ordering and says so; heroes picked in under 0.5% of matches are left out.
- **Mastery:** the 124 heroes without a full plan show a quick plan from data the app already had (phases, combo, who beats them).
- **Build tab:** real pictures for skills, spells, emblems and talents.
- **Checked:** all five checks; web build in Arabic and English with a mocked server, including a mission from its button to its reward. Not tested on a phone. No database change.
- **Open:** in the owner's video the card picture of Floryn's "Melody of Light" looks broken; the file is in Supabase Storage and was not opened.

## Moving skins, items in a row, lighter effects (2026-12-25, owner request)
- **OTA check:** neither `expo-video` nor `expo-av` is in runtime 1.1.0, and both need a new APK, so nothing was installed. `expo-image`, already in the app, plays animated WebP, GIF and AVIF: silent, looping, kept on disk.
- **`LiveSkinStage`:** `videoUrl` plus `posterImage` (the still skin, shown while loading, offline, or when the file fails). Fades into `#09090F` on four sides, stops when the screen is hidden or with reduced motion. Used on the profile, the shop preview and Home. An mp4 link keeps the still skin in this version (`domain/cosmetics/live.ts`).
- **Data:** `liveVideoUrl` in a skin's `preview_config_json`, optional, https only; admins set it on `/shop`. No migration. No skin has one yet.
- **Tools:** `scripts/make-live-skin.sh in.mp4 out.webp` turns a video into the WebP; `scripts/make-live-sample.py` drew the bundled sample. The owner's preview box plays the sample or a file from the phone.
- **Items:** right under the character, one row per type that scrolls sideways: take off, owned, ready, then what playing opens. One tap puts an owned piece on. What is sold moved to the shop's new "gear" tab, and the row ends with a card that leads there. Trying gear hides the chosen stage or skin, which used to cover it.
- **Smoothness:** rows render only what is in sight, boxes in rows no longer pulse, turning and glowing layers are drawn once on Android, and settings have "light effects". The preview box shows frames per second on the phone itself.
- **Leftovers:** first-run page `/setup`; share pages `/s/hero|player|post/<id>` on the admin site, open to everyone and with public data only.
- **Checked:** all five checks; web build with a mocked server: change a weapon, claim, sample skin on three screens, setup. Smoothness, battery and the moving skin were not measured on a phone.

## Patch page, app guide, verify once (2026-12-25, owner request)
- **Patch:** `/patch`, and a "Patch" tab in Community, show every hero of the latest official patch. The four counters (all, buffed, nerfed, adjusted) are the filters. A hero is one row that opens to "was / now" for each number (`domain/official/patch.ts`). The player's own heroes come first. The short card in Community shows names and opens the full list, instead of "+22" that led nowhere. Only hero changes are stored by the sync; item and map changes of a patch are not.
- **Guide:** `/guide` explains every section in one line with a way in, after six first steps. It follows the first-run page, and Home links to it. A test fails when a new section has no line.
- **Verification (055, live since 2026-12-25):** once per account instead of every 90 days, with three screenshots: profile and total matches, highest rank, main heroes. An approval ends on 2099-12-31, so teams, LFG, tournaments and account deletion read it as before; players verified today stay verified. Older app versions can still send one picture. The admin sees the three side by side and which are missing. The season mission hides for a player who is already verified.
- **Consequence to know:** match counts in LFG are the ones from the day of the verification.
- **Checked:** all five checks (new database tests for the three pictures), and the web build with the real patch notes and a mocked server, including sending three pictures. Not tested on a phone.

## Posts instead of comics (2026-12-25, owner decision)
- The community takes any post: words, a picture, or both, up to 1000 characters (056, live since 2026-12-25). The "comic / meme" choice is gone; old ones stay and show as posts. Review before publishing and three posts a day are unchanged.
- App versions from before this skip the new posts instead of breaking. Sending from the new version needs 056 on the server first.
- The author's notification now says "taken down" when a published post is removed.
- Checked: all five checks, with new database tests for posts without a picture. Not tested on a phone.

## App 1.2.0: video skins and a Build APK button (2026-12-25, owner agreed)
- **Native change:** `expo-video` added, version 1.2.0, versionCode 7. OTA updates after this merge reach only 1.2.0 installs, so PR 73 is merged first and everyone then installs the new APK once.
- **`LiveSkinStage`:** an mp4 or webm link now plays: silent, looping, over the player's own music, kept on disk, paused when the screen is hidden or with reduced motion. The still skin shows until the video plays, and again if it fails. Animated WebP works as before. The preview box accepts a video from the phone.
- **Build APK (`.github/workflows/build-apk.yml`):** run by hand. Builds on GitHub's machine or on Expo, and the GitHub build fails if the server address is missing from the app.
- **Also in this APK for the first time:** the hardening set up earlier (R8, no cleartext traffic, no device backup, login session in the Keystore). R8 can break a native library, so the APK needs a full try on a phone.
- **Checked:** all five checks; a real mp4 on the profile and Home in the web build. Not tested on a phone.
- **Trial build:** the GitHub build ran once from the branch and succeeded in 22 minutes, 156 MB for all processor types, signed with the key kept by Expo. It was before the last small video fix. The file was not opened or installed.

## Account needed, two per phone (2026-12-25, owner decision for closed testing)
- **`AccountGate`:** the app opens only for a signed-in player. Welcome, sign-in, sign-up and password reset stay open; every other screen and link goes to Welcome. A signed-in player who loses the network stays in. One switch turns it off later: `ACCOUNT_REQUIRED` in `domain/account/gate.ts`.
- **Two accounts per phone (migration 058):** `claim_device` keeps the first two accounts on a phone and answers `full` to a third; sign-up asks `device_has_room` before it sends an e-mail. Deleting an account frees its place; admins are not counted. The phone is a one-way hash of its Android ID, and the privacy page says so.
- **Not by IP, on purpose:** mobile networks put many people behind one IP, and a phone's IP changes.
- **Limits:** if the check cannot reach the server it lets the player in, and a modified app could get around it.
- **No new APK:** `expo-application` is already inside 1.2.0, so OTA is enough.
- **Checked:** all five checks; guest, refused sign-up, full phone, sign-out and signed-in in the web build with a stand-in device id. Not tested on a phone, where the real Android ID is read.
## QA pack: eight fixes (2026-12-25, owner request)
- **Links:** an empty or unknown address opens Home at once, and a gift notification always leads to the profile.
- **Profile:** a skeleton until the session and the account are loaded. "Guest" appears only when nobody is signed in.
- **Counter page header and patch card:** already fixed in PR 72 and 73; checked again, also at 320 dp.
- **One patch number:** `hooks/useCurrentPatch.ts` (official notes, then the last one seen, then `CURRENT_PATCH_VERSION`). Data collected on an earlier patch carries an "older data" mark; a tap names its patch, so nothing old is passed off as new.
- **Borders:** `AvatarWithBorder` everywhere. Each border's real opening was measured (`domain/cosmetics/frameFit.ts`), because they differ in size and are not in the middle; a test fails when a shop border has no measurement.
- **Shop:** a Coins purchase puts the item on at once, on the profile and Home.
- **Preview tools:** off by default, behind "Developer mode" in Settings (preview channel only). A chosen stage or trial video shows only while it is on.
- **Checked:** all five checks and the web build with a mocked server. JavaScript only. Not tested on a phone.
## Dashboard redesign and speed (2026-12-25, owner request)
- **Region:** `apps/admin/vercel.json` runs the server code in Dublin, next to the database (eu-west-1). Without it Vercel uses Washington by default, and every page makes several calls in a row.
- **Moving between sections:** a visited page opens again from the browser's memory for two minutes; any save clears it. Next's own client cache is used, so no new library.
- **Lists:** real pages for the shop (12, 24 or 48), reports, notifications, community, audit log, heroes, items, builds and counters (`lib/paging.ts`, `components/Pager.tsx`). Edit forms are drawn only when opened. `select('*')` is gone from the lists.
- **Measured** with the same made-up data and 90 ms per database call: the shop page went from 1,931 KB and 10,256 elements to 118 KB and about 530; going back to a visited section from about 700 ms to about 50.
- **Look:** grouped sidebar (every page is in it, a test checks), path at the top, compact page titles and numbers, matt cards without shadows or blur.
- **Shop:** search that forgives Arabic spelling, categories, filters, order, cards or table, real pictures (`scripts/make-shop-art.mjs` cuts them from the app's artwork; run it when that changes), and a side panel to add or edit. A refused form keeps what was typed.
- **Server dot:** asks `/api/health` once a minute while the tab is open.
- **Checked:** all five checks, both builds, and every shop action in a browser against a fake server. The live dashboard needs the owner's login.
## Joining a squad from the app (2026-12-25, owner request)
- **Before:** a "looking for" post led only to the player's card, and joining needed the invite code by hand.
- **Now:** "apply" on a team's post, "invite" on a player's post, with a few words. The other side gets a notification and a push, sees the name, rank, verified matches and heroes, and answers in `/lfg/requests`. "Accept" puts the player in the team, closes the post, tells whoever was waiting, and shows both the other's in-game ID.
- **Posts:** two days instead of seven, renewable for a week after they end. Posts already live keep their date.
- **Server (057, not applied yet; needs the owner's yes):** `lfg_requests`, written only by functions. Verification, minimum matches, team size, captain, blocks, mutes, suspension and 20 requests a day are checked there. Requests are deleted after 60 days.
- **Merge order:** 057 first, then this. JavaScript only, so it reaches 1.2.0 installs as an update.
- **Privacy text** says who sees what, and when.
- **Checked:** all five checks with 29 new database tests; web build in Arabic and English with a mocked server. Not tested on a phone.
- **Next:** chat, with one "message request" from someone who does not follow you (owner decision 2026-12-25).

## Two moving frames, and many gifts at once (2026-12-25, owner request)
- **Frames:** `border-queen-of-ice` (SSSR) and `border-admin`, drawn by `AnimatedAvatarBorder` from the owner's animated WebP. `intensity="compact"` (lists), reduced motion, light effects and hidden screens show the still picture. The frame takes its whole room, so it covers no text.
- **Ids:** the database allows dashes only in a slug, so `border_queen_of_ice` and `border_admin` are the art names and the slugs use dashes.
- **Photo:** same centre as the owner's spec (50% across, 48% down). 56% wide in Queen of Ice instead of 50%, which left a dark gap at the sides; 43% in ADMIN.
- **ADMIN is for the team only:** the database refuses it to players, the shop hides it from them, and it goes with the admin role. Today's admins receive it. White patches left in its picture were removed.
- **Queen of Ice has no price yet:** it is a gift or a prize until the owner sets one in the shop page.
- **Gifts:** the player's page has a list of pictures with search and types. `admin_grant_cosmetics` gives all the chosen items or none, and the player gets one notification.
- **Migration 059** before the merge. JavaScript and pictures only (927 of 930), so OTA to 1.2.0 is enough.
- **Checked:** all five checks; both frames in the web build (AR, EN, reduced motion); the gift list in a local dashboard with made-up data. Not tested on a phone.

## Moving borders, gear that shows, and fixes from the owner's 8-minute video (2026-12-25)
- **Crash fixed** (Sentry ABOUELELA-MAP-4, 4 times): leaving the guide. An effect without braces returned the store's answer, and React ran it as a clean-up. Four such effects fixed; ESLint now refuses new ones.
- **Every border moves:** `BorderLife` adds a soft band of light, twinkling stones and each border's own particles over the existing picture, on the UI thread and with no new files. In lists only the light runs; it stops on hidden screens and for "less motion". A test fails if a new border has no motion.
- **Haneen frame** (`border-haneen`, migration 060): a personal gift (`giftOnly`), seen in the shop only by who has it; given from the admin gift list. Migration 060 goes live **after** the OTA, because older bundles do not know `giftOnly`.
- **Gear shows on the character:** trying a piece on lifts the skin or stage; putting it on or buying it takes the skin off and says so.
- **Sizes:** stage wings and swords are kept inside the character's box (no longer cut by the slots or the shop's edge); mecha, void and valkyrie match the other bodies; bigger wings and weapon on the gear warrior.
- Shop: all borders are in the borders tab. Hero page: the chosen tab scrolls into view. Counter page: back button and hero name stay on a solid bar. No "(0)" skins while loading; missions load with skeletons. Formal Arabic changed to Egyptian on 12 screens.
- JavaScript and pictures only (930 of 930 update pictures: **no free slot left**), so OTA to 1.2.0 is enough. Checked on the web build in Arabic and English, not on a phone.

## Match videos read by Gemini (2026-12-26)
- Dashboard page **Match analysis** (`/matches`): an admin adds a public YouTube link with the times of one game (draft start, game start, game end). Gemini reads the draft first (short, in detail), then the game, and gives the moments that decided it with a reason and a lesson in Egyptian Arabic.
- Nothing reaches players: a reading waits for review, the reviewer corrects the draft in the form, and a draft with a missing or doubled hero cannot be approved. Approved games are stored for the AI coach, which comes later.
- **How it runs:** `match_analyses` (migration 061, admins only) → pg_cron once a minute → Edge Function `match-analysis` → Gemini Interactions API in the background. The function accepts only the waiting row's own secret. The key is the Supabase secret `GEMINI_API_KEY`; busy models give way to the next in `GEMINI_MODEL`. One game at a time, up to 7 hours of video a day (the free tier reads 8).
- Wrong times cost little: when the first part shows no draft, the reading stops there and says so.
- The video is never downloaded: Gemini opens the public link itself.

## Borders in the leaderboard (2026-12-26)
- The leaderboard shows the border each player wears: moving in the top three, still in the rows. One call for the whole list (`get_worn_borders`, migration 062); hidden profiles show none, and without the function the list looks as before.
- The ADMIN frame stays as in PR 80 (the owner left out giving it to new admins by itself): art, database lock, shop, profile, Home, public card, less motion. JavaScript only, so OTA to 1.2.0 is enough.
- **Haneen frame, from the owner's pack:** the pack's 1.6:1 art (576×360, 32 frames) replaces the one cut from the video; white left in the opening and two white feather frames were cleaned. Where the photo has a line of its own (profile card, public card) the wings spread to 3.12 × the photo, as the pack asks; next to a name (Home, shop, leaderboard) the frame stays smaller. A price set by an admin puts it in the shop.

## A second look at match readings (2026-12-26)
- **Check step:** after the game is read, Gemini gets the draft again (sharp, for the bans) and every moment as a 45-second clip. Each moment then carries a verdict (seen, corrected, wrong, not visible), a confidence and the first wording. If this step fails, the reading still goes to review, marked.
- **Official skill texts** of the ten heroes (`official_heroes`, synced from mobilelegends.com) go with the request; effects and numbers outside them must not be written.
- **Review:** the admin ticks the moments to keep (wrong and not visible ones start unticked) and opens each one on YouTube. Migration 063.
- **First live try (MPL ID S18 final, game 7):** the second look named five bans of the red side as sure, and none fitted the first look or the written source. A ban now stays only when both looks read it: that left four, all in the written source. The same try called all eight moments right with 10/10, so its confidence is not proof; the reviewer still watches the moments.

## Blue and green checks (owner request 2026-12-26)
- **Blue:** the account is verified (once, for good, as in 055). **Green:** verified in this season, which is the missions' season: a quarter of the year in Cairo. When it ends the check turns blue until the player sends new screenshots and an admin approves them.
- A verified player can renew from the verification screen; while that request waits, or if it is refused, he stays verified everywhere (before, a newer request hid the approval in the app).
- Shown by the name on Home, the profile, the public card, the leaderboard, the games boards, posts, comments and squad posts. `get_account_marks` (migration 064) answers a whole list in one call; hidden profiles show none.

## 2026-12-26: ideas from players (migration 065, waits for the owner)
- A window on Home asks for a suggestion, a design, or a skin with the player's name. It opens by itself from the second day of use, at most once a month, and never after "do not show again". The foot of Home always opens it.
- Each idea is a support ticket (`idea` / `design` / `skin`), so the thread, the reply alert and the limit of five open tickets are the existing ones. Pictures go to the private `idea-pictures` bucket (5 MB, five a day) and leave with the account.
- Admin: Support has a "Player ideas" filter and shows the picture.
- Order: apply 065 first, then merge. Without it the database refuses the new ticket kinds.

## 2026-12-26: whole videos in the queue, and lessons in the AI coach (migration 066, waits for the owner)
- **Queue:** an admin pastes up to 30 YouTube links. The function looks at 4 seconds every 5 minutes, reads the game clock and works out each game's start and end; the games then join the queue of 061. Start = place in the video minus the clock, so it is exact unless the game was paused before the first look.
- **Quota:** a "limit reached" answer from every model rests the queue for 30 minutes and never fails a game. `match_ai_usage` keeps the day under 7 hours of video.
- **Notice:** the owners get one notification when nothing of a video waits any more.
- **Lessons:** `get_match_lessons` gives players the moments of approved games only. They show in Coach, on `/coach/lessons` (filter by hero) and on the hero's Mastery tab, each with its YouTube second. No chat (owner decision).
- Order: apply 066, deploy `match-analysis`, then merge.

## 2026-12-26: app 1.3.0, videos and lives inside the app (owner agreed to the native libraries)
- **Native change:** `react-native-webview`, `react-native-view-shot`, `expo-audio` (no microphone), `expo-screen-orientation`, `expo-sharing`, `expo-keep-awake`. Version 1.3.0, versionCode 8. In use now: web view, orientation, keep awake. View shot, sharing and audio are for share cards and game sounds, so those need no new APK.
- **Not added:** Google Play Billing and AdMob. Both need the owner's accounts and ids first.
- Lessons play in their card: YouTube's own player, from ten seconds before the moment, 35 seconds, one at a time. Nothing is cut, copied or drawn over it.
- `/live/[id]` plays YouTube and TikTok streams. TikTok has no official LIVE player, so its web page is shown; the button to TikTok is always there.
- **No Coins for watching YouTube:** its developer policy (III.F.3.c) forbids rewards for views.
- Merge after PR 90. OTA updates after this merge reach only 1.3.0 installs.

## 2026-12-26: live challenges (migration 067, waits for the owner)
- An admin opens one question with two to four choices and 1 to 50 Coins, for up to 60 minutes. Players answer once, free. When he gives the right answer the server pays the winners, once each. Ten a day at most; cancelling pays nobody.
- Shown in Community > Live and under TikTok lives. Never beside a YouTube player (policy III.F.3.c).
- Admin: `/challenges`. Counts stay hidden from players until the answers close.
- `docs/release/`: the approvals list and one SQL file for 066 + 067. `STATUS.md` was rewritten and `HANDOFF.md` brought up to date.
- Build APK takes a note that shows on expo.dev.
