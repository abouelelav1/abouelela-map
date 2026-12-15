# MOBA PRO — Master Execution Roadmap (Phased Build Plan)

> **Official Brand:** MOBA PRO  
> **Architecture:** Hybrid Offline-First (SQLite + 824 compressed WebP icons) + Online Supabase Cloud (Delta Sync, CDN Banners, Auth, Seasonal Verification, Real-Money Orders, Tournaments & Community)  
> **Payments Policy:** Zero virtual Coins balance. Real-money purchases only:
> - **Android In-App:** Google Play Billing (`google_play_billing`)
> - **Web Checkout Portal:** InstaPay / Vodafone Cash / Fawry (`web_instapay`, `web_vodafone_cash`, `web_fawry`)

---

## Phase 1 — MOBA PRO Identity, Smooth Loading & Core Hardening (COMPLETED IN THIS UPDATE)
- [x] Rebrand mobile app (`app.json`, `welcome.tsx`, `ar.ts`, `en.ts`, `theme.ts`) and Admin Dashboard (`ar.ts`, `en.ts`, `ui.tsx`) to **MOBA PRO**.
- [x] Fix `metro.config.js` (remove `unstable_enablePackageExports = false`, make Windows asset watcher opt-in) to eliminate LogBox errors and HMR `(1 module)` reload loops.
- [x] Upgrade `start-mobile.bat` to auto-clean stuck port 8081 processes before starting Expo.
- [x] Upgrade `GameDataProvider` boot screen to an animated **MOBA PRO** pulsing splash with glowing progress bar.
- [x] Implement **Hybrid Media Service** (`hybridMedia.ts` + `remote_media_assets` table) so heavy 16:9 hero/tournament banners stream from CDN with disk cache while 824 game icons stay 100% offline.
- [x] Implement **Seasonal 90-Day Player Verification** (`009_moba_pro_verification_and_payments.sql`, `verificationService.ts`, `/account/verify` screen, Profile KPI & renewal countdown).
- [x] Remove virtual Coins balance from Profile & `BillingService.ts`; add **Google Play Billing + Web InstaPay/Vodafone Cash/Fawry** (`payment_orders` + `webCheckout.ts`).

## Phase 2 — Content Depth & Visual Polish (NEXT)
- [ ] Complete Egyptian Arabic editorial guides (overview, Early/Mid/Late tips, combos, builds) for top 40 Meta heroes (expanding from 12/133).
- [ ] Complete passive explanations & situational tips for top 50 Meta items (expanding from 28/104).
- [ ] Complete counter explanations for top 100 matchups (expanding from 33/214).
- [ ] Generate & bundle 10 lightweight WebP polish graphics (3 onboarding slides, 4 empty-state illustrations, 3 section banners).
- [ ] Add Admin Verification Review Queue page (`/verifications`) to approve/reject seasonal player screenshots in 1 click.
- [ ] Add Forgot Password / OTP flow & Expo Push Notifications setup.

## Phase 3 — Competitive Ecosystem (Tournaments, Matches & Teams)
- [ ] Supabase schema (`010_tournaments_teams.sql`): `tournaments`, `tournament_registrations`, `tournament_matches`, `match_disputes`, `teams`, `team_members`.
- [ ] Tournament creation, Solo/Team registration (requires active 90-day verified profile), Knockout & Double Elimination Bracket UI.
- [ ] Match result submission with screenshot proof + opponent confirmation + Admin dispute review.
- [ ] Teams & Clans management (create team, invite by verified MOBA PRO profile, roster roles, scrim challenges).
- [ ] Find Players (LFG) filter by Role, Rank, Total Matches & availability.

## Phase 4 — Web Top-Up Portal & Google Play Billing Live Integration
- [ ] Build `apps/web-checkout` (Next.js) for Egyptian players paying via **InstaPay / Vodafone Cash / Fawry** with instant order reference & receipt upload.
- [ ] Connect `react-native-iap` / Google Play Billing adapter inside `apps/mobile/src/services/billing/` with Supabase Edge Function server-side receipt verification.
- [ ] Partner Store offers & Pro Pass activation linked to `payment_orders`.

## Phase 5 — Academy, News, Analytics & Shareable Cards
- [ ] Shareable Player ID Card & Build Card image export (for Facebook / TikTok / WhatsApp stories with MOBA PRO watermark).
- [ ] Interactive Lane Rotation & Turtle/Lord objective timing guide.
- [ ] Patch Notes & Meta Tier List tracker synced from Admin Snapshots.
- [ ] MOBA PRO Academy structured lessons (Beginner → Mythic Glory).

## Phase 6 — Community, Live Streams & Support Center
- [ ] Community Feed (posts, build discussions, clips) with moderation & anti-spam rate limits.
- [ ] Live Streamers directory (YouTube / Facebook / TikTok Live embeds & notifications).
- [ ] Seasonal Rankings / Leaderboards & Daily/Weekly XP Missions (XP & cosmetic badges only — zero virtual Coins).
- [ ] In-app Support Tickets & Bug Reporting center.
