# ABOUELELA MAP — v1.0 Execution Roadmap

> **Quality over speed (owner decision, 2026-12-15):** no fixed deadline. A task is done only when it reaches commercial quality and passes every required check (`npx tsc --noEmit`, unit + offline + RLS tests, AR + EN screenshots). Update this file and `PROGRESS.md` and commit after every completed step, so any new session can pick up cleanly.

## Phase 1: Foundation & Database
- [x] Task 1: Initialize monorepo structure (`/apps/mobile` with Expo Router + TypeScript, `/packages/shared`, `/supabase`) and configure strict TypeScript + design tokens file (`theme.ts`) with Dark Gaming Premium colors.
- [x] Task 2: Configure bilingual i18n (`ar` RTL / `en` LTR) with language switcher, RTL-safe layout helpers, and base 5-tab navigation shell (Home, Heroes, Compete/Draft, Explore/Items, Profile).
- [x] Task 3: Write complete Supabase PostgreSQL migrations (`/supabase/migrations/001_v1_schema.sql`) and RLS policies for: `profiles`, `game_accounts`, `game_versions`, `heroes`, `hero_skills`, `hero_counters`, `items`, `item_components`, `emblems`, `battle_spells`, `builds`, `build_items`, `drafts`, `draft_picks`, `admin_roles`, `audit_logs`.
- [x] Task 4: Create realistic bilingual (AR/EN) seed dataset (`/packages/shared/seed/mlbb-seed.json`) with 12 iconic MLBB heroes (across Tank, Fighter, Assassin, Mage, Marksman, Support), their skills, counter relationships with explanations, 20 core items with components/passives, emblems, battle spells, and sample builds.
- [x] Task 5: Implement Offline SQLite engine (`/apps/mobile/src/db/`) using `expo-sqlite` that initializes from the bundled seed JSON on first launch and supports versioned sync via `data_versions`, with clean query hooks via TanStack Query.

## Phase 2: Core UI & Game Intelligence Screens
- [x] Task 6: Build reusable Gaming Premium UI kit (`/apps/mobile/src/components/ui/`): `HeroCard`, `ItemTile`, `RoleBadge`, `EffectivenessBar`, `SearchBar`, `FilterChips`, `SkeletonCard`, `EmptyState`, `SectionHeader`.
- [x] Task 7: Build Home screen (global search across heroes/items/counters, quick access cards, featured meta heroes, current patch badge, guest-friendly onboarding banner) and Global Search modal.
- [x] Task 8: Build Heroes List screen (instant search, filter by Role/Lane/Difficulty, smooth grid) and Hero Details screen (overview, stats, skills & combos, Early/Mid/Late tips, recommended builds, emblems, spells).
- [x] Task 9: Build Counter Heroes System: Hero picker -> ranked Counters list with effectiveness score, reason, key skills, recommended counter items, mistakes to avoid, data source/patch badge, plus 2-Hero Comparison view.
- [x] Task 10: Build Items & Equipment Guide (category tabs: Attack, Magic, Defense, Movement, Jungling/Roaming; item details modal/screen with price, stats, passive, upgrade path/components, when to buy, when NOT to buy, alternatives).
- [x] Task 11: Build Emblems, Battle Spells, and Roles & Lanes Guides (EXP, Gold, Mid, Jungle, Roam with rotation, positioning, and objectives guide).

## Phase 3: Interactive Tools & Player Accounts
- [x] Task 12: Build Builds System: Browse hero builds, Build Details (ordered 6 items + emblem + spell + notes), and Builds Creator (create, save locally/to Supabase, copy/share build).
- [x] Task 13: Build Draft Assistant: Interactive 5v5 Team Setup (Allies + Enemies + Bans), rule-based recommendation engine using `hero_counters` + role coverage to suggest optimal Picks/Bans, detect team weaknesses (e.g., missing frontline/CC/magic damage), and explain each suggestion.
- [x] Task 14: Implement Supabase Auth (Welcome, Login, Register, Guest Mode continue) + Player Profile screen (display name, country, optional MLBB ID & Server ID clearly marked unverified/self-reported, favorite roles/heroes, saved builds, language/settings).

## Phase 4: Independent Web Admin & Content Pipeline
- [x] Task 15: Initialize `/apps/admin` with Next.js (App Router + TypeScript + Tailwind Dark Theme) and Supabase Auth middleware restricted to `admin_roles` (`super_admin`, `content_editor`).
- [x] Task 16: Build Admin Dashboard overview + Heroes & Skills CRUD (create/edit hero AR/EN, skills, difficulty, roles) with `audit_logs` recording.
- [ ] Task 17: Build Admin Items, Counters, and Builds management screens + Bulk JSON Import/Export tool to publish a new `game_versions` snapshot for the mobile offline engine.
- [ ] Task 18: Expand `/packages/shared/seed/mlbb-seed.json` with a clean data-validation script (`validate-seed.ts`) ensuring zero broken hero/item/counter IDs and complete AR/EN translations.

## Phase 5: Hardening & Release Prep
- [ ] Task 19: Audit the entire mobile app for RTL/LTR visual issues, offline behavior without internet, TypeScript strict errors, and add unit tests for the Counter scoring and Draft recommendation engines.
- [ ] Task 20: Configure `app.json` (Android package name, permissions; icons, splash screen and adaptive icon already point at `assets/images/app-icon.jpg` — see Visual Assets) and `eas.json` (preview APK + production AAB profiles) + write `RELEASE_CHECKLIST.md` for Android APK build and Google Play submission.

## Visual Assets (PRD v2 §3.3 + owner update 2026-12-15)
- [x] V1: Use the three original brand JPGs as-is: `app-icon.jpg` for the app icon, Android adaptive icon, splash and web favicon in `app.json` (Expo icon generation verified), `home-spotlight-banner.jpg` behind the Home meta-hero card, `cosmetics-store-banner.jpg` behind the cosmetics store header; RTL/LTR-aware `BrandBanner`.
- [x] V2: Drop-in image slots: `src/assets/asset-slots.json` + `scripts/asset-manifest.cjs` generate `localAssets.generated.ts` and the root `ASSETS_NEEDED.md` (present / missing / wrong ratio / misnamed); Metro regenerates on start and watches `assets/images/` so copied images appear live; `AssetImage` + `DarkFallback`.
- [x] V3: Wire every visual slot: hero portraits + optional hero banners, item / emblem / spell icons, avatar borders, profile themes, profile banners, badges, partner offer art and partner logos (bundled file → https URL → dark fallback).
- [ ] V4 (owner: design/content — not a coding task): supply original artwork for the slots still listed as missing in `ASSETS_NEEDED.md` (cosmetics, banners, offers, partner logos). Copy files into the listed paths; no code change needed. Drop-ins also override any 🎮 game-pack icon.

## Game Asset Pack (owner decision 2026-12-15 — see CLAUDE.md Game Data Policy)
- [x] G1: `raw-mlbb-assets/` git-ignored; `scripts/process-game-assets.ts` (sharp) compresses hero portraits, items, emblems, talents, battle spells and skills to WebP in `apps/mobile/assets/game/` (823 images, 3.6 MB) and generates `assetRegistry.ts`; resolver order drop-in → game pack → remote → fallback; skill and talent icons in the app; ASSETS_NEEDED marks pack-covered slots 🎮; disclaimer credits Moonton.
- [ ] G2: Merge game facts from `raw-mlbb-assets/data.json` (133 heroes, 104 items, emblems, talents, spells, counters) into `mlbb-seed.json` + SQLite, keeping our AR/EN editorial texts.
- [ ] G3: Heavy art (hero splash, HD skins) outside the APK — waiting for the rest of the owner's step 3 instructions.
