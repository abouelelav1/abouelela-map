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
