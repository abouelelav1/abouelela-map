# MOBA PRO — Roadmap (single source of truth)

> This file replaces `TASKS.md`, `MOBA_PRO_ROADMAP.md` and `CLAUDE_HANDOFF.md`.
> Rules for working on the repo live in `CLAUDE.md`; the history of finished work lives in `PROGRESS.md`.
> Every task below is done only when CI is green (typecheck, mobile + admin unit tests, DB/RLS tests, seed validation) and it has AR + EN screenshots for UI work.

## Owner decisions in force

| Date | Decision |
| --- | --- |
| 2026-12-15 | Quality over speed, no fixed deadline. |
| 2026-12-15 | Game icon pack from `raw-mlbb-assets/` is bundled as WebP; splash art and skins are never in the APK. |
| 2026-12-16 | Brand is **MOBA PRO** (`com.mobapro.app`, `mobapro://`). The npm scope `@abouelela/*` stays as an internal name only. |
| 2026-12-16 | `mlbbhub.com` tiers, builds and counters may be imported, tagged `reference` under patch `2.2.23`; hero banners are self-hosted. |
| 2026-12-16 | **Payments follow Google Play policy:** digital goods only through Google Play Billing, no virtual coins, no InstaPay / Vodafone Cash / Fawry checkout, free tournaments. |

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
- No live Supabase project is connected; everything is verified in CI against PGlite.
- Editorial depth: guides for 12 / 133 heroes, item notes for 28 / 104, editorial counter reasons for 33.
- DB tests cover 001–013, 016 and 017; tournaments admin flows (014 guards) have no dedicated DB tests yet.

## Development plan

### Phase 1 — Launch foundation (next)
- [ ] 1.1 Connect a real Supabase project: apply 001–017, create buckets, set `mobapro://auth/reset` redirect, enable `pg_cron` for the two jobs, create the first `super_admin`; document it in `RELEASE_CHECKLIST.md`.
- [ ] 1.2 Google Play Billing adapter (`react-native-iap` or RevenueCat) behind `BillingService`; products `cosmetic_<slug>` and `moba_pro_pass`; restore purchases.
- [ ] 1.3 `verify-google-play-receipt`: verify the token with the Android Publisher API (service account secret), check the catalog price on the server, call `complete_google_play_order`, acknowledge the purchase; handle refunds / voided purchases (Real-time Developer Notifications → status `refunded`, item revoked).
- [ ] 1.4 Push notifications end to end: `expo-notifications` permission flow, `saveExpoPushToken` after sign-in, token removal on sign-out, deep links from a notification, admin dispatcher tested against Expo's push API.
- [ ] 1.5 DB tests for 014 (match update guard, `has_active_verification` privacy) and the tournaments admin RPCs.

### Phase 2 — Content depth (what makes the app worth opening daily)
- [ ] 2.1 Editorial guides (Egyptian Arabic + English) for the 40 most-picked heroes: overview, early / mid / late tips, combos.
- [ ] 2.2 Item notes for the 50 core items (when to buy / not to buy, alternatives).
- [ ] 2.3 Counter reasons for the top 100 matchups, written in-house.
- [ ] 2.4 Patch tracker: patch notes and a tier list page fed by admin snapshots, with "what changed for my heroes".
- [ ] 2.5 Onboarding slides and empty-state illustrations (10 WebP images, original art).

### Phase 3 — Competitive growth
- [ ] 3.1 Double-elimination brackets and match scheduling with reminders (push).
- [ ] 3.2 Scrim challenges between teams; team pages with history and results.
- [ ] 3.3 Seasonal leaderboards (tournament points, verified players only) and XP badges.
- [ ] 3.4 Streamer integration: tournament pages link the live stream (YouTube / Facebook / TikTok) and "going live" notifications.

### Phase 4 — Monetization that fits Google Play
- [ ] 4.1 Pro Pass (seasonal, Google Play subscription or one-time product): exclusive cosmetics, advanced Draft insights, no ads.
- [ ] 4.2 Partner stores: offer pages and click tracking reporting for partners (partners take their own payments outside the app).
- [ ] 4.3 Sponsored tournaments: sponsor banners on tournament pages and in the bracket, with a sponsor report.

### Phase 5 — Community & sharing
- [ ] 5.1 Shareable player card and build card images (WhatsApp / Facebook / TikTok) with the MOBA PRO watermark.
- [ ] 5.2 Community feed (builds, clips, discussions) with moderation, reports and rate limits.
- [ ] 5.3 MOBA PRO Academy: structured lessons from beginner to Mythical Glory.

### Phase 6 — Release
- [ ] 6.1 Play Console listing (AR + EN), privacy policy, data safety form, content rating; disclaimer that the app is unofficial and artwork belongs to Moonton.
- [ ] 6.2 Internal → closed testing with real players in Egypt; crash and analytics dashboards.
- [ ] 6.3 Production release and the Arab-world rollout (more servers, Gulf payment pricing through Play).

## Risks to keep in view
- **Moonton IP:** bundled icons and imported reference data can lead to a takedown or Play rejection; keep the disclaimer, never use splash art or skins in store graphics, and be ready to swap to original art.
- **Play policy:** any link or button to an outside payment for digital goods inside the Play build can get the app removed. Partner offers must stay physical goods / third-party services.
- **Data freshness:** reference data is tied to patch 2.2.23; every game patch needs an import and a new snapshot.
