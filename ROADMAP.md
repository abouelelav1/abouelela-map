# MOBA PRO — Roadmap (single source of truth)

> This file replaces `TASKS.md`, `MOBA_PRO_ROADMAP.md` and `CLAUDE_HANDOFF.md`, and carries the master plan adopted on 2026-12-19.
> Rules for working on the repo live in `CLAUDE.md`; the history of finished work lives in `PROGRESS.md`.
> Every task below is done only when CI is green (typecheck, mobile + admin unit tests, DB/RLS tests, seed validation) and it has AR + EN screenshots for UI work.

## Owner decisions in force

| Date | Decision |
| --- | --- |
| 2026-12-15 | Quality over speed, no fixed deadline. |
| 2026-12-15 | Game icon pack from `raw-mlbb-assets/` is bundled as WebP; splash art and skins are never in the APK. |
| 2026-12-16 | Brand is **MOBA PRO** (`com.mobapro.app`, `mobapro://`). The npm scope `@abouelela/*` stays as an internal name only. |
| 2026-12-16 | `mlbbhub.com` tiers, builds and counters may be imported, tagged `reference` under patch `2.2.23`; hero banners are self-hosted. |
| 2026-12-16 | **Payments follow Google Play policy:** digital goods only through Google Play Billing; no InstaPay / Vodafone Cash / Fawry checkout. |
| 2026-12-19 | Master plan adopted (8 phases below). Name stays **MOBA PRO**. **Coins are earn-only** (never bought, sold or cashed out); paid items have a direct Google Play price; one price per item. **Tournaments are free**, prizes from sponsors. Sign-up OTP by **email**. Launch with a closed beta after Phase 3 instead of waiting for everything. |

## Where the product stands (2026-12-19)

**Done**
- Offline game intelligence: 133 heroes, 541 skills (Arabic translated), 104 items, emblems, spells, counters, builds, lane guides; SQLite with versioned sync; search, compare, Draft Assistant.
- Accounts: sign up / in, guest mode, profile, forgot / reset password, 90-day seasonal verification with screenshot upload.
- Competitive: tournaments list + details + single-elimination bracket, registration, match report / confirm / dispute; teams with invite codes; LFG; XP missions; support tickets; in-app notifications inbox.
- Admin: heroes / skills / items / counters / builds CRUD, snapshots, audit log, verification queue, tournaments, missions, support desk, notifications, read-only Google Play orders.
- Database: migrations 001–017 with RLS on every table and server-only writes for anything of value; CI runs everything on each push / PR.

**Known gaps**
- Google Play Billing is not wired yet: the app uses `UnavailableBillingService` and the `verify-google-play-receipt` Edge Function returns 501 (fail-closed) until Android Publisher verification is implemented.
- Push: tokens are stored (`push_tokens`, `upsert_push_token`) but the app does not request permission or register a token yet (`expo-notifications` is not installed); the admin dispatcher has no device to reach.
- Scheduled jobs (`expire_player_verifications`, `finalize_stale_match_reports`) need `pg_cron` enabled on the Supabase project.
- A Supabase project exists (`uerqdkomfleopohkzceb`) and an Expo project (`laden1/moba-pro`), but which migrations are applied there has not been checked; everything is verified in CI against PGlite.
- Editorial depth: guides for 12 / 133 heroes, item notes for 28 / 104, editorial counter reasons for 33.
- DB tests cover 001–013, 016 and 017; tournaments admin flows (014 guards) have no dedicated DB tests yet.

## Development plan (master plan of 2026-12-19, mapped onto the existing code)

Rules from the master plan: one phase at a time; a phase closes only when its acceptance criteria pass (UI, logic, backend, errors, security, tests, performance, docs). Never rebuild finished parts without a technical reason; extend the existing tables instead of duplicating them (`teams` = squads, `lfg_posts` = recruitment, `xp_missions` = missions, `cosmetic_items` / `user_cosmetics` = store / inventory, `audit_logs` = admin audit, `profiles` = player profiles).

### Phase 0 — Lock the decisions
- [x] 0.1 Google Play-only payments, free tournaments, one push-token table, cleanup, merged docs (PR #1).
- [x] 0.2 Earn-only Coins economy: one price per item, server-side coin purchase with idempotency key and wallet lock, `grant_reward`, mission coin rewards, append-only ledger (migration 017).
- [x] 0.3 CI green on Node 22; PR #1 merged into `main`.

### Phase 1 — Foundation
- [ ] 1.1 Real Supabase project (001–019 applied and recorded in `supabase_migrations.schema_migrations` on 2026-12-19; SMTP fixed with a Gmail app password, sign-up codes arrive), buckets, `mobapro://auth/reset` redirect, `pg_cron` jobs, first `super_admin`, documented in `RELEASE_CHECKLIST.md`.
- [x] 1.2 Email OTP sign-up in the app: 6-box code entry (paste / autofill / Arabic digits), auto-verify, resend with the server's cooldown, "confirm with a code" from login, branded template in `supabase/templates/confirm-signup.html`. Owner: paste the template in the Supabase dashboard (it must contain `{{ .Token }}`).
- [ ] 1.3 OTA: runtime version (`appVersion` policy), EAS channels, `owner: laden1`, `extra.eas.projectId` and `updates.url` (Expo project `laden1/moba-pro`) are set; CI now publishes an OTA update to the `preview` channel after every green push to `main` that touches the app (needs the `EXPO_TOKEN` repo secret); still needed: a new release build with these settings, then an update tested on it.
- [ ] 1.4 Native libraries: gesture handler + root view and bottom-sheet provider are installed and wired (2026-12-19); still needed: a development / preview build tested on a real Android phone, then use bottom sheets in the Phase 2 screens.
- [ ] 1.5 Push notifications: app side done (permission after sign-in, Expo token saved with `upsert_push_token`, Android channel, tap opens the safe in-app route, inbox refresh, token removed on sign-out); still needed: a new build, then a test push from the admin dispatcher.
- [ ] 1.6 Crash reporting: Sentry wired (off unless `EXPO_PUBLIC_SENTRY_DSN` is set; no PII, account id only). Still needed: Sentry project + DSN in EAS env, analytics uploader, final native APK (`versionCode` bump).

### Phase 2 — Identity & Home
- [ ] 2.1 Design system pass (tokens, skeleton / empty / error components, animation presets) without removing existing features.
- [x] 2.2 Home dashboard: player summary (name, Player ID, level + XP bar, Coins, streak, inbox bell with unread badge, guest sign-up prompt), featured tournament (open seats first, then live, then next; hidden states never broken), meta spotlight, 8 tools + "All tools", sponsored, featured heroes, top 3 players, top counters, dataset KPIs.
- [x] 2.3 Floating bottom navigation: rounded bar above the gesture area, centre Draft button opening the Draft Assistant full screen, Explore moved to Home "All tools" (route kept), Android back returns to Home first.
- [ ] 2.4 Global search: heroes, players, teams, tournaments, streams.
- [x] 2.5 Player ID, levels, achievements, streaks, leaderboards, follows — migration 018 + 019 (follow by player number, audited achievement edits); app: Player ID + streak on the profile, daily check-in, leaderboard (rows open the player card), achievements, public player card `mobapro://player/<number>` with follow / unfollow (optimistic) and share; admin: achievements editor (create, edit, pause; rewards earn-only).

### Phase 3 — Tournaments complete → closed beta
- [ ] 3.1 Multi-filter listing (type, status, date, server, slots, sponsor) and detail tabs (overview, bracket, matches, participants).
- [ ] 3.2 Scheduling slots set by admin (1v1 sessions, 5v5 matches), auto-close full slots, reminders.
- [ ] 3.3 No-show, rescheduling, admin override with audit, double elimination.
- [ ] 3.4 Realtime registration seats, match status and results.
- [ ] 3.5 Sponsors and prizes on tournaments; Coins / XP / badge rewards through `grant_reward`; share results.
- [ ] 3.6 Team challenges (scrims); Streaming Center with stream links managed by admin.
- [ ] 3.7 Closed testing with real players in Egypt (D1 / D7 retention, crashes).

### Phase 4 — Heroes & Meta
- [ ] 4.1 Win / pick / ban rates with source and date (never shown as official), meta tiers, synergies, lane recommendations.
- [ ] 4.2 Splash art and skins from Supabase Storage with caching and fallbacks (never in the APK or store graphics).
- [ ] 4.3 Favorites, recommended teammates, hero history; admin meta editor with dataset versions and incremental sync.
- [ ] 4.4 Content depth: in-house guides for 40 heroes, notes for 50 items, reasons for 100 counters.

### Phase 5 — Draft
- [ ] 5.1 Deeper analysis (damage balance, CC, durability, mobility, teamfight) with a radar chart; no full re-render per pick.
- [ ] 5.2 Save / resume / share drafts and draft history.
- [ ] 5.3 AI layer through an Edge Function (no keys in the app), timeout and fallback to the rules engine.

### Phase 6 — Community & safety
- [ ] 6.1 Feed: posts, media upload, comments and replies, reactions, follows, tags, pagination, realtime.
- [ ] 6.2 Safety first: block, report, mute, moderation dashboard, rate limits, upload checks, policies for under-18 players.
- [ ] 6.3 Creator hub (basic): creator pages, stream schedule, videos.

### Phase 7 — Monetization & launch
- [ ] 7.1 Google Play Billing live + real `verify-google-play-receipt` (Android Publisher API, acknowledge, refunds through RTDN).
- [ ] 7.2 MOBA PRO PLUS subscription (Google Play subscription; no competitive advantage, a free Draft stays useful).
- [ ] 7.3 Store polish (categories, previews, seasonal offers), admin store / economy / transactions / revenue analytics, feature flags.
- [ ] 7.4 Final QA (OTP, registration, brackets, sync, draft, wallet, notifications, RLS, offline, OTA, performance, accessibility), Play listing, privacy policy, data safety, release.

### After launch
Academy, paid coaching, creator revenue share, ELITE tier, clans / guilds — each needs legal and payment review first.

## Risks to keep in view
- **Moonton IP:** bundled icons and imported reference data can lead to a takedown or Play rejection; keep the disclaimer, never use splash art or skins in store graphics, and be ready to swap to original art.
- **Play policy:** any link or button to an outside payment for digital goods inside the Play build can get the app removed. Partner offers must stay physical goods / third-party services.
- **Data freshness:** reference data is tied to patch 2.2.23; every game patch needs an import and a new snapshot.
