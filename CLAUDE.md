# MOBA PRO — Project Rules & Architecture

## Identity & Scope
- Independent companion platform for Mobile Legends: Bang Bang (MLBB), NOT affiliated with Moonton.
- Official brand: **MOBA PRO** (`com.mobapro.app`, `mobapro://`).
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

- **Owner decision (2026-12-25):** every screen follows the Compete style: cut-corner frames (`ChamferBox`, `TacticalFrame`), cards gunmetal `#14151A` / `#1E2027` with steel borders `#30333B`, forged gold for actions and selection, small radii. Purple stays for the Draft button, rarity and role accents. Where the list above or "Production UI Stack" differs, this line wins.
- **Owner decision (2026-12-25, later):** Home is a game lobby after the owner's reference picture: arena stage with the player's own character, mode posters, violet neon glass buttons (`features/home/lobby/`, colours in `lobby` of the theme). On Home only, this wins over the gunmetal line above.
- **Owner decision (2026-12-25):** the Academy and the training games use the app's dark look (`#09090F`, `#141222`, purple and gold), with no white or green screens. This replaces the 2026-12-24 decision to keep the original green design. Colours: `features/academy/theme.ts`; text is Cairo like the rest of the app.

## Security & Data Rules (Non-Negotiable)
- NEVER expose `SUPABASE_SERVICE_ROLE_KEY` in mobile or client code.
- Enable RLS on every table.
- Offline Game Knowledge uses read-only versioned local SQLite synced from JSON/Supabase `data_versions`.
- Never fabricate live official MLBB player stats; always label data source (`editorial` vs `reference` vs `community`) and `game_version`.

## Ownership split (owner decision 2026-12-19)
- **Gemini owns the visual identity** (theme, `components/ui`, icons and artwork, screen styling, motion). Its rules are in `GEMINI.md`.
- **Claude owns everything else**: database, RLS, Edge Functions, domain / services / repositories / hooks, screen logic and states, tests, CI, releases and OTA, and reviewing + merging Gemini's `ui/*` branches.
- Claude does not redesign the look; when logic work needs UI, it builds a plain, fully-stated screen with the existing components and leaves the styling to Gemini.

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
- In-house guides are written as `editorial`: Egyptian colloquial Arabic plus English, tagged with the editorial baseline patch (`1.9.62`).
- **Owner decision (2026-12-15) — game asset pack:** the owner keeps a scraped pack (`raw-mlbb-assets/`, from `mlbbhub.com`; git-ignored, never committed) and chose to use it despite the rights risk (Google Play IP policy, Moonton takedown):
  - Game **icons** (hero portraits, items, emblems, talents, battle spells, skills) are bundled as compressed WebP in `apps/mobile/assets/game/` via `npx tsx scripts/process-game-assets.ts` (also writes `apps/mobile/src/assets/assetRegistry.ts`). Owner drop-ins in `assets/images/` override them.
  - Hero **splash art and skins are never bundled** in the APK (size).
  - The in-app disclaimer must say the app is independent and unofficial and that the artwork belongs to Moonton.
- **Owner decision (2026-12-16) — `mlbbhub.com` game data, patch unification & self-hosted banners:**
  - The owner explicitly approved importing hero **tiers / Meta flags**, **recommended builds**, and **counter matchups (including win-rate delta explanations)** from `mlbbhub.com` into `packages/shared/seed/mlbb-seed.json`.
  - Every `mlbbhub.com` record MUST be tagged `dataSource: 'reference'` and unified under `REFERENCE_PATCH = '2.2.23'` (heroes, items, battle spells, counters, and builds). Our in-house AR/EN `editorial` guides (12 core heroes, 33 editorial counters, 12 editorial builds) are never overwritten by reference imports.
  - Every build's `emblemTalentIds` MUST strictly belong to its declared `emblemId` (enforced by `scripts/validate-seed.ts` and the mobile SQLite importer).
  - Hero HD splash banners (133 heroes) MUST be **self-hosted in our Supabase Storage `public-banners` bucket** (`storage://public-banners/heroes/<slug>.jpg` in `public.remote_media_assets`, uploaded via `node scripts/upload-hero-banners.mjs`), never hotlinked directly from `akmweb.youngjoygame.com`.

## Monetization, Economy & Cosmetics Rules (owner decisions 2026-12-16 and 2026-12-19)
- **Coins are earn-only**: missions, tournaments, achievements and events. They are never sold, bought, transferred or cashed out (`store_credit` is refused by the database).
- Each cosmetic has **one** price: Coins (`price_coins`) **or** Google Play (`price_egp`), or none (reward only).
- **Owner decision (2026-12-25) — rewarded ads:** any cosmetic may also be unlocked by watching N rewarded ads (`price_ads`), next to its Coins or Google Play price. Ads never give Coins. Only the `admob-ssv` Edge Function counts a view, after checking Google's signature. Ads appear only when the player asks for one, are rated G, and exclude gambling, alcohol, dating, adult, loans and similar categories (halal rule).
- **Pro content never ships in the app:** its text lives in `premium_content` (RLS, active Pro only) and is never saved on the phone.
- **Server-authoritative economy:** the app never changes a balance. Coin purchases go through `purchase_cosmetic_with_coins(item_id, idempotency_key)` (price and balance read in the database, wallet row lock, idempotent). Rewards go through `claim_mission_reward` or `grant_reward(user, coins, xp, reference)` (idempotent by reference). `wallet_transactions` is append-only.
- Real-money digital goods (cosmetics, Pro Pass, later the PLUS subscription) are sold **only** through Google Play Billing via `BillingService`. No InstaPay / Vodafone Cash / Fawry / web checkout, no receipt uploads, and no in-app link to an outside payment for digital goods.
- The app never writes payment orders. It sends the Play purchase token to the `verify-google-play-receipt` Edge Function, which verifies it with Google and calls `complete_google_play_order` (service role). Fulfilment checks the catalog price on the server.
- Tournaments are free to enter (`entry_fee_egp = 0`); prizes come from sponsors.
- Partner offers, sponsored placements and click tracking live in Supabase with RLS. Clicks are recorded by an insert-only path; partners take their own payments outside the app.

## Autonomous Execution Rules
1. Complete ONLY ONE unchecked `[ ]` task from `ROADMAP.md` per session, unless the user explicitly asks for several (as with the phased A/B/C plan).
2. Never leave placeholder screens, `TODO` stubs, or broken imports.
3. Before finishing a task, run `npm run typecheck`, the unit tests and `npm run test:db`, and fix every failure. CI (`.github/workflows/ci.yml`) runs the same checks on every push and PR.
4. Mark the completed task as `[x]` in `ROADMAP.md`, append a concise summary to `PROGRESS.md`, and run `git add -A && git commit -m "feat: <task title>"`.

## Community (owner decision 2026-12-25)
- The community is for general posts (words, pictures, or both), not only comics. Every post is reviewed before it is public.

## Closed testing (owner decision 2026-12-25)
- The app needs an account while testing is closed. Guest browsing (see Identity & Scope) is off through `ACCOUNT_REQUIRED` in `apps/mobile/src/domain/account/gate.ts`; the rule comes back when that is `false`.
- Each phone takes two accounts (migration 058). It is counted by a hash of the Android ID, not by IP: mobile networks put many people behind one IP. Admins are not counted.
