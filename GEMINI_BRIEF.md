# MOBA PRO — Brief for Gemini (visual identity)

> **ملخص لأبوالعلا:** الملف ده بتديه لجيمناي عشان يفهم التطبيق قبل ما يشتغل. فيه: التطبيق بيعمل إيه، يجيب الكود إزاي من GitHub، يشتغل في إيه وميلمسش إيه، كل الشاشات وحالاتها، ألوان وخطوط الهوية، وطريقة تسليم الشغل.
>
> Last updated: 2026-12-19 · Repo: `https://github.com/abouelelav1/abouelela-map` (branch `main`)

---

## 1. What MOBA PRO is

An independent, **unofficial** companion app for *Mobile Legends: Bang Bang* (MLBB), Egypt first (Arabic RTL + English LTR), then the Arab world. Not affiliated with Moonton.

- **Game intelligence (works for guests, offline):** 133 heroes, items, emblems, battle spells, counters, builds, lane guides, tier list, hero compare, draft helper.
- **Players & competition (sign-in by email code):** player card with a public number (#10001…), XP / levels, achievements, daily streak, follow players, leaderboard, free tournaments with sponsor prizes, teams, LFG (find players), support tickets, notifications.
- **Cosmetics & economy:** avatar frames, name colours, badges, player-card themes. **Coins are earn-only** (never sold). Paid items are Google Play only.
- **Admin dashboard (Next.js):** content, tournaments, verifications, analytics, users (gifts / suspension), audit.

Tone: **luxurious obsidian-dark esports**, premium, not childish. Reference screenshots are in `abouelela-map-design-refs/` (10 images: playoffs bracket, hero guide, counters, items grid, rating ring, purple/gold gaming UI, tournament tracker, hero showcase, esports home, profile dashboard).

## 2. Get the code and run it

```bash
git clone https://github.com/abouelelav1/abouelela-map.git
cd abouelela-map
npm install                 # Node 20+ (CI uses 22)
npm run mobile              # Expo dev server (apps/mobile)
npm run admin               # Admin dashboard (apps/admin)
npm run typecheck           # must pass before every push
npm run test -w apps/mobile # must pass before every push
```

- The app needs `apps/mobile/.env` with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` — **ask the owner**; never commit it. Without it the app still runs on its bundled offline data (guest mode).
- Stack: Expo SDK 58, React Native 0.88, Expo Router, TypeScript strict, Reanimated 4, expo-linear-gradient, expo-blur, react-native-svg, expo-image, FlashList, expo-haptics, lucide-react-native, @gorhom/bottom-sheet. **Do not add libraries** without asking Claude (native ones need a new APK build).
- Never run `eas build` or `eas update`. CI publishes the over-the-air update automatically when a branch is merged into `main`.

## 3. Who owns what

Full rules: **`GEMINI.md`** (read it first) and `CLAUDE.md`.

| Gemini (look) | Claude (logic) — do not change |
| --- | --- |
| `apps/mobile/src/theme/` (colours, gradients, type, spacing, radii, shadows, motion) | `supabase/` (database, security, functions, tests) |
| `apps/mobile/src/components/ui/` and `components/cosmetics/` | `packages/shared/` (types, seed data) |
| `apps/mobile/assets/images/` (icons, artwork, emblems, backgrounds) | `apps/mobile/src/domain/`, `services/`, `repositories/`, `db/`, `stores/`, `lib/` |
| Styles, layout, animation, haptics, icons inside screen files and `features/*/*.tsx` | Any `hooks.ts` / `use*.ts`; what a screen loads, where a button goes, validation, analytics |
| `apps/admin/src/app/globals.css` (admin look) | `app.json`, `eas.json`, `package*.json`, `.github/` |

**Golden rule:** restyle every state, never remove one. Each screen has Loading (skeleton), Empty, Error, Offline and Guest states — keep them all.

## 4. Design system (current)

- Background `#09090F` (obsidian) · Card surface `#141222` · Card border `#2A2444`
- Primary purple `#7C3AED` / hover `#9333EA` · Gold `#F59E0B` / highlight `#FBBF24`
- Text `#F8FAFC` · secondary `#94A3B8` · muted `#64748B`
- Success `#10B981` · Danger `#EF4444` · Warning `#F59E0B`
- Cards: gradient `#12101E → #09090F` with a thin `1px rgba(124,58,237,0.45)` glow border.
- Purple and gold are for buttons, badges and glows — **never large flat purple backgrounds**.
- Fonts: **Cairo** (all Arabic + general UI), **Rajdhani** (numbers, tiers, prices, scores, English game terms like KDA, EXP Lane, Buff/Nerf). Android ignores `fontWeight` for custom fonts — use the per-weight family names in `theme/typography.ts`.
- Role accents per hero role are in `theme/theme.ts`.
- Accessibility: touch targets ≥ 44 px, contrast ≥ 4.5:1, `accessibilityLabel` on icon buttons, respect Reduce Motion.
- RTL: every layout must mirror correctly in Arabic; English game terms stay readable inside Arabic sentences.

Shared UI components today (`components/ui/`): AppText, AssetImage, BrandBanner, CategoryTabs, DataSourceBadge, EffectivenessBar, EmptyState, ErrorState, FilterChips, FormField, GlowRing, GradientBackground, GradientButton, GradientCard, HeroArtwork, HeroAvatar, HeroCard, ItemTile, OtaUpdateBanner, RatingRing, RoleBadge, RoleIcon, SearchBar, SectionHeader, Skeleton, StatTile, TierBadge. Cosmetics: AvatarFrame, CosmeticVisuals, PlayerCard, WalletPills. Layout: Screen, BackHeader, FeatureLinkCard.

## 5. Navigation and screens (`apps/mobile/src/app/`)

**Bottom tabs** (floating bar, blur): Home · Heroes · **Draft (centre button)** · Compete · Profile.

| Screen | File | What it shows |
| --- | --- | --- |
| Welcome | `welcome.tsx` | First-run intro, language choice |
| Home | `(tabs)/index.tsx` | Player summary card, featured tournament, top players strip, 8 tool tiles, offers |
| Heroes | `(tabs)/heroes.tsx`, `hero/[id].tsx` | Hero list with role / tier filters; hero page (skills, builds, counters, tips, rating ring, banner) |
| Draft | `draft.tsx` | Pick / ban helper with suggestions |
| Compete | `(tabs)/compete.tsx` | Tournaments, teams, LFG, leaderboard entry points |
| Profile | `(tabs)/profile.tsx` | Player card, XP bar, stats, verification, wallet, links; **suspension banner** (new) |
| Items / Emblems / Spells / Lanes | `items.tsx`, `items/[id].tsx`, `emblems.tsx`, `spells.tsx`, `lanes.tsx` | Game reference |
| Counters | `counters.tsx`, `counters/[heroId].tsx` | Who beats whom, with win-rate deltas |
| Builds | `builds.tsx`, `builds/[id].tsx`, `builds/create.tsx` | Editorial + community builds, build creator |
| Compare | `compare.tsx` | Two heroes side by side |
| Search | `search.tsx` | Global search (Arabic-aware) |
| Tournaments | `tournaments/index.tsx`, `tournaments/[id].tsx` | List, details, register, bracket |
| Teams / LFG | `teams/*`, `lfg/index.tsx` | Teams and finding players |
| Leaderboard | `leaderboard/index.tsx` | XP ranking |
| Player card | `player/[number].tsx` | Public player card, follow, share |
| Achievements / Missions | `achievements/index.tsx`, `missions/index.tsx` | Progress, rewards |
| Cosmetics | `cosmetics.tsx` | Shop + owned items, equip |
| Stores / offers | `stores.tsx`, `stores/[offerId].tsx` | Partner offers |
| Notifications | `notifications/index.tsx` | Inbox (kinds include the new `gift` and `account_notice`) |
| Support | `support/index.tsx`, `support/[id].tsx` | Tickets and chat |
| Account | `account/edit.tsx`, `account/verify.tsx` | Edit profile, seasonal verification |
| Auth | `auth/login.tsx`, `register.tsx`, `forgot.tsx`, `reset.tsx` | Email + 6-digit code sign-up and password reset |

## 6. Artwork and assets

- Game icons (hero portraits, items, emblems, spells, skills, talents) are bundled as WebP in `apps/mobile/assets/game/` (generated — don't edit) and resolved through `assetRegistry`. Owner drop-ins in `apps/mobile/assets/images/` override them; slots and sizes are listed in **`ASSETS_NEEDED.md`**.
- Hero splash banners are hosted remotely (Supabase Storage), never bundled.
- **Never redraw or trace Moonton art.** New original artwork (rank emblems, achievement badges, frames, backgrounds, empty-state illustrations) is welcome.
- The in-app disclaimer (independent, unofficial, artwork © Moonton) must stay visible.

## 7. Visual work waiting for Gemini (priority order)

1. **Design system pass (ROADMAP 2.1):** finalise tokens in `theme/`, unify cards / buttons / chips / skeletons, motion presets (Reanimated), haptics on key taps.
2. **Notifications:** give the `gift` (🎁) and `account_notice` kinds their own icon and colour in `notifications/index.tsx` (`iconForKind`; today they fall back to the megaphone).
3. **Suspension banner** (`features/account/SuspensionBanner.tsx`): currently plain; style it as a serious danger card, keep its text, button and logic.
4. **Achievements and rank emblems:** original badge art per achievement category and per level tier.
5. **Player card / cosmetics:** richer frames and card themes (`components/cosmetics/`), share-image look.
6. **Empty / error / offline illustrations** shared across screens.
7. Admin dashboard look (`apps/admin/src/app/globals.css`) to match the app.

## 8. How to deliver

1. **Claude creates your branch** from the latest `main` (named `ui/<task>`) and tells the owner its name. Start with:
   `git fetch origin && git checkout ui/<task> && git pull`
2. Work only in the files listed under "Gemini" above.
3. Run `npm run typecheck` and `npm run test -w apps/mobile` yourself and read the output — both must end without errors.
4. Push to the same `ui/<task>` branch (never to `main`). **Every push is checked automatically on GitHub** (typecheck + tests); a red ❌ in the branch's Actions tab means it will not be merged yet.
5. Take screenshots in **Arabic and English**.
6. The owner tells Claude; Claude reviews, merges and the update reaches phones automatically.
7. If a design needs new data, a new screen state, a library or a helper that does not exist — write it in your summary and Claude adds it.

### React Native 0.88 notes
- `StyleSheet.absoluteFillObject` no longer exists. Use `StyleSheet.absoluteFill` as a style prop, or spread `absoluteFillObject` from `@/theme`.
