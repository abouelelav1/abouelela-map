# ABOUELELA MAP — Project Rules & Architecture

## Identity & Scope
- Independent companion platform for Mobile Legends: Bang Bang (MLBB), NOT affiliated with Moonton.
- v1.0 Goal: Production-ready Android mobile app (React Native + Expo + TypeScript + Expo Router) + independent Next.js Admin Dashboard + Supabase PostgreSQL backend.
- Target market: Egypt first (Arabic RTL + English LTR). Guest browsing for Game Intelligence must work without login.

## Tech Stack (Strict)
- Mobile (`/apps/mobile`): React Native, Expo (SDK latest stable), TypeScript (strict), Expo Router, TanStack Query, Zustand, `expo-sqlite` for offline game knowledge, `@supabase/supabase-js`, `i18next` + `react-i18next`.
- Admin (`/apps/admin`): Next.js (App Router), TypeScript, Tailwind CSS, Supabase SSR.
- Database (`/supabase`): PostgreSQL migrations + strict Row Level Security (RLS) policies.
- Shared (`/packages/shared`): Shared TypeScript types, Zod schemas, and constants.

## Design System (Gaming Premium — Dark Mode Default)
- Primary Background: `#09090F` (Obsidian Black)
- Elevated Surface / Cards: `#141222` (Deep Dark Violet)
- Card Border: `#2A2444`
- Primary Accent: `#7C3AED` (Electric Purple) / Hover `#9333EA`
- Secondary Accent: `#F59E0B` (Championship Gold) / Highlight `#FBBF24`
- Primary Text: `#F8FAFC`, Secondary Text: `#94A3B8`
- Status Colors: Success `#10B981`, Danger `#EF4444`, Warning `#F59E0B`
- Every screen MUST have proper Loading (Skeleton), Empty State, and Error State.
- Support Arabic (RTL) and English (LTR) cleanly. Keep English game terms (EXP Lane, Gold Lane, KDA, Buff/Nerf) legible inside Arabic text.

## Security & Data Rules (Non-Negotiable)
- NEVER expose `SUPABASE_SERVICE_ROLE_KEY` in mobile or client code.
- Enable RLS on every table.
- Offline Game Knowledge uses read-only versioned local SQLite synced from JSON/Supabase `data_versions`.
- Never fabricate live official MLBB player stats; always label data source (`editorial` vs `community`) and `game_version`.

## Team Operating Model (8 roles — every phase passes all 8 gates)
We work as a full product team building a flagship commercial product: Egypt first, then the Arab world, then global, and fit to demo to partner stores, sponsors and large companies.
1. **Product Architect:** real daily value for players, full extensibility (the platform's 23 sections plug in without rebuilds), and readiness for partnerships and monetization.
2. **UI/UX Designer (esports studio level):** follow `abouelela-map-design-refs/` + `DESIGN_SPEC.md` literally.
3. **Senior Mobile Developer:** clean, 60 FPS code, smooth motion (Reanimated), perfect RTL/LTR.
4. **Backend Engineer:** secure business logic, the sync layer, and offer/referral tracking.
5. **Database Architect:** scalable migrations with indexes, foreign keys, version history and soft delete (`deleted_at`).
6. **Game Data Engineer:** rich, well-documented hero, skill, item, counter and build data, tagged with patch and source.
7. **Security Engineer:** strict RLS on every table; no leaked keys; no client-side tampering with wallets, cosmetics or offers (server-side verification only).
8. **QA Engineer:** a phase closes only after `npx tsc --noEmit`, unit + integration + offline + RLS tests, and real AR + EN screenshots.

## Engineering Depth (no harmful shortcuts)
- Never trim features or code just to reduce line count. Build each module to full production depth across clean layers: `domain/`, `services/`, `repositories/`, `hooks/`, `components/`, `screens/`.
- Every screen runs on real logic and handles edge cases: offline, skeletons, empty and error states, smart Arabic search, multi-filter, save/share, analytics events.
- Strict Repository / Service separation, so new engines and sections can be added later.

## Production UI Stack (installed and actually used)
- `expo-linear-gradient`, `expo-blur` (bottom tab bar), `react-native-svg` (rings, frames, role icons), `react-native-reanimated`, `expo-image` (supports `image_url` / `icon_url` with rich SVG fallbacks — never empty circles), `@shopify/flash-list` (lists), `expo-haptics` (interactions), `lucide-react-native`.
- Fonts: **Cairo** for Arabic text; **Rajdhani** for numbers, tiers and English game terms.
- Visual tone: luxurious obsidian dark. Cards `#12101E → #09090F` with a thin `1px rgba(124,58,237,0.45)` glow border. Purple `#7C3AED` and gold `#F59E0B` are for buttons, badges and glows only — never large flat purple backgrounds.

## Game Data Policy
- Game data is written in-house as `editorial`: Egyptian colloquial Arabic plus English, tagged with the patch.
- Never copy third-party prose (tips, explanations, lore, matchup reasons) from guides or databases (e.g. mlbbhub.com, mlbb.io). Our texts stay our own.
- **Owner decision (2026-12-15) — game asset pack:** the owner keeps a scraped pack (`raw-mlbb-assets/`, from mlbbhub.com; git-ignored, never committed) and chose to use it despite the rights risk (Google Play IP policy, Moonton takedown):
  - Game **icons** (hero portraits, items, emblems, talents, battle spells, skills) are bundled as compressed WebP in `apps/mobile/assets/game/` via `npx tsx scripts/process-game-assets.ts` (also writes `apps/mobile/src/assets/assetRegistry.ts`). Owner drop-ins in `assets/images/` override them.
  - Hero **splash art and skins are never bundled** in the APK (size).
  - Game **facts** (roles, lanes, skills, numbers, item/emblem stats, hero relations) may be imported from the pack; our AR/EN editorial texts are never overwritten.
  - The in-app disclaimer must say the app is independent and unofficial and that the artwork belongs to Moonton.

## Monetization & Cosmetics Rules
- Partner offers, sponsored placements and click tracking live in Supabase with RLS. Clicks are recorded by an insert-only path.
- Cosmetics, wallets and transactions are granted **only** by server-side (service role / security definer) functions. The client can only read its own rows and equip items it owns.
- Payments go through the `BillingService` interface (RevenueCat / Google Play Billing adapters at launch). No real payment code ships before then.

## Autonomous Execution Rules
1. Complete ONLY ONE unchecked `[ ]` task from `TASKS.md` per session, unless the user explicitly asks for several (as with the phased A/B/C plan).
2. Never leave placeholder screens, `TODO` stubs, or broken imports.
3. Before finishing a task, run `npx tsc --noEmit` in the affected app(s) and fix all TypeScript errors.
4. Mark the completed task as `[x]` in `TASKS.md`, append a concise summary to `PROGRESS.md`, and run `git add -A && git commit -m "feat: <task title>"`.
