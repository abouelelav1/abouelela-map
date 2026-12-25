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
| 2026-12-24 | Operating rules: Claude works phase by phase; preview updates go out after green CI; **public release and irreversible database changes need the owner's explicit approval each time**. No Credits, Coins only. iOS after Android. Existing documents are extended, not duplicated. |
| 2026-12-19 | Master plan adopted (8 phases below). Name stays **MOBA PRO**. **Coins are earn-only** (never bought, sold or cashed out); paid items have a direct Google Play price; one price per item. **Tournaments are free**, prizes from sponsors. Sign-up OTP by **email**. Launch with a closed beta after Phase 3 instead of waiting for everything. |

## Where the product stands (2026-12-19)

**Done**
- Offline game intelligence: 134 heroes, 545 skills (Arabic translated), 104 items, emblems, spells, counters, builds, lane guides; SQLite with versioned sync; search, compare, Draft Assistant.
- Accounts: sign up / in, guest mode, profile, forgot / reset password, 90-day seasonal verification with screenshot upload.
- Competitive: tournaments list + details + single-elimination bracket, registration, match report / confirm / dispute; teams with invite codes; LFG; XP missions; support tickets; in-app notifications inbox.
- Admin: heroes / skills / items / counters / builds CRUD, snapshots, audit log, verification queue, tournaments, missions, support desk, notifications, read-only Google Play orders.
- Database: migrations 001–043 with RLS on every table and server-only writes for anything of value; CI runs everything on each push / PR.

**Known gaps**
- Google Play Billing is not wired yet: the app uses `UnavailableBillingService` and the `verify-google-play-receipt` Edge Function returns 501 (fail-closed) until Android Publisher verification is implemented.
- Push: registration is wired (`expo-notifications` + `PushBridge`/`pushRegistration`, `upsert_push_token`, admin dispatcher), but it has not been verified end-to-end on a physical device build and no RTDN/push test exists yet (task 1.2).
- Live Supabase project `uerqdkomfleopohkzceb` has every migration applied (checked 2026-12-24); 7 `pg_cron` jobs run. Expo project: `laden1/moba-pro`.
- Editorial depth: guides for 12 / 134 heroes, item notes for 28 / 104, editorial counter reasons for 33.
- DB tests cover 001–043, including the tournament admin flows and the 014 match-update guard / payment fulfilment RPCs; migration 015 (remote hero-banner seed) still has no dedicated DB test.

## Development plan (master plan of 2026-12-19, mapped onto the existing code)

Rules from the master plan: one phase at a time; a phase closes only when its acceptance criteria pass (UI, logic, backend, errors, security, tests, performance, docs). Never rebuild finished parts without a technical reason; extend the existing tables instead of duplicating them (`teams` = squads, `lfg_posts` = recruitment, `xp_missions` = missions, `cosmetic_items` / `user_cosmetics` = store / inventory, `audit_logs` = admin audit, `profiles` = player profiles).

### Phase 0 — Lock the decisions
- [x] 0.1 Google Play-only payments, free tournaments, one push-token table, cleanup, merged docs (PR #1).
- [x] 0.2 Earn-only Coins economy: one price per item, server-side coin purchase with idempotency key and wallet lock, `grant_reward`, mission coin rewards, append-only ledger (migration 017).
- [x] 0.3 CI green on Node 22; PR #1 merged into `main`.

### Phase 1 — Foundation & operations
- [x] 1.0 Email OTP sign-up (6-digit code, resend with cooldown, branded template).
- [x] 1.1 Password reset by 6-digit e-mail code (also the `mobapro://auth/reset` link as a fallback) + branded "Reset password" template.
- [ ] 1.2 Push notifications + OTA tested on the 1.1.0 build; test push from the admin dispatcher.
- [ ] 1.3 Crash reporting (Sentry) verified with a test error (account id only).
- [x] 1.4 Growth analytics (migration 020 + app uploader + admin /analytics): events table in Supabase, funnels, D1/D7/D30 retention, top screens and exits, tournament / search / invite usage, admin dashboard. No personal data.
- [x] 1.5 Supabase production: storage buckets (4 present), `pg_cron` jobs (analytics-purge, migration 023), first `super_admin` (owner account #10001).
- [ ] 1.6 Monitoring & backups (**owner 2026-12-19: Google Drive backup moved to the very end of the plan**): error / latency alerts; **owner decision 2026-12-19: daily database backup to the owner's Google Drive** (scheduled CI job, `pg_dump` → Drive) until revenue pays for Supabase Pro; restore tested.
  - [x] 1.6a Daily snapshot inside the database (migration 037, 7 days, restore tested live). Covers mistakes, **not** the loss of the Supabase project.
  - [ ] 1.6b Encrypted daily copy outside Supabase (Google Drive); workflow and restore script are ready and tested on a sample database; needs the owner to enter the secrets on GitHub. Storage files are not covered yet either.
  - [x] 1.6c Hourly self-check warns super admins in the app and on the dashboard (migration 044); app errors go to Sentry, which e-mails the owner.
- [x] 1.7 RLS / permissions / security review of every table plus common attack tests (see `SECURITY_REVIEW.md`).
- [x] 1.8 Admin & operations (start): users page (search, suspend, history) and app statistics, plus owner-requested gifts: add / deduct Coins and XP, free cosmetics, hand-awarded achievements, profile edits.

### Phase 2 — Identity & account
- [ ] 2.1 Design system unification + rank emblems, avatar frames, achievement badges (Gemini).
- [x] 2.2 Home dashboard and floating tab bar with centre Draft.
- [x] 2.3 Global search: heroes (offline, AR + EN), players (number or name), teams, tournaments, recent searches.
- [x] 2.4 Player ID, levels, achievements, streaks, leaderboard, follows, public player card, admin achievements editor (migrations 018–019).
- [x] 2.5 Full player profile: displayed badges, activity log, main heroes, roles, in-game rank, language and play times.
- [x] 2.6 Account & privacy settings: profile visibility, hide activity, change e-mail / password, **delete account** (Google Play requirement).
- [x] 2.7 Notification preferences per type (tournaments, follows, support, offers) and quiet hours.

### Phase 3 — Tournaments → closed beta
- [x] 3.0 Split the large screens (tournament detail 851 lines, LFG 756, teams) with no visual change.
- [x] 3.1 Multi-filter listing, detail tabs, match schedule, auto-close full slots, reminders.
- [x] 3.2 No-show (forfeit after a grace period), rescheduling, withdrawal, disputes and refereeing.
- [x] 3.3 Results log and verification: proof image, both sides confirm, referee decision, full tournament change history.
- [ ] 3.4 Realtime seats / match status / results; double elimination.
  - [x] 3.4a Open tournament screens refresh by themselves when seats, status or results change (migration 044).
  - [ ] 3.4b Double elimination.
- [ ] 3.5 Sponsors and prizes; Coins / XP / badge rewards through `grant_reward`; share results.
  - [x] 3.5a Coins / XP for places 1–3 paid by a super admin, sponsor on the tournament, share the result (migration 041).
  - [ ] 3.5b Badge or cosmetic rewards.
- [ ] 3.6 Team challenges (scrims) and Streaming Center.
- [ ] 3.7 Organizer dashboard: Organizer role granted by admins; organizers create and run tournaments (teams, player checks, schedule, results, prizes). Tournaments stay free; prizes only from sponsors.
- [ ] 3.8 Closed beta with 30–50 players in Egypt (D1 / D7, crash rate < 1%).

### Phase V — From the owner's phone recording (2026-12-25, 6:33)
Found on a real phone; the web preview does not show most of them. Order = order of work.
- [x] V.1 Broken or wrong (before the beta), migration 045 live. Phone check still needed
  - [x] Hero page: tabs slide under the status bar and the title sits on top of the text while scrolling.
  - [x] Update banner covers the back button and title, cannot be closed; white flash while the update is applied.
  - [x] Mission progress reads "2 / 0" in Arabic instead of "0 / 2".
  - [x] Home win rate is a fixed "—% soon" though live official rates are in the database; "Meta heroes" shows B-tier heroes from a fixed list; "TIER B" / "META S+" is cut off.
  - [x] Compare says "no matchup data" and shows 0 for ratings we do not have; official matchups exist.
  - [x] Achievements never unlock by themselves, "First steps" included; award the old ones too.
  - [x] Player photo missing on the leaderboard and the player card (Home shows it).
  - [x] Shop preview shows "Player" with no photo instead of the signed-in player; "wearing now" on an item that is only being tried; the buy button looks active before Google Play purchases open.
  - [x] Block question is cut off; replace the 38 system alerts with our own dialog.
- [ ] V.2 Look and language
  - [x] Real spell and skill pictures in the hero's build tab.
  - [ ] Small grey text: raise the 11 px size and the contrast. (2026-12-25: the smallest theme size is 12 now; a few fixed 11 px labels and the contrast are left.)
  - [ ] English mode still shows Arabic titles; Arabic mode shows lore, "strong against" and patch notes in English.
  - [ ] One digit style and one patch number (now 1.9.62, 2.2.23 and 2.2.38).
  - [ ] Blank second when opening Heroes and hero tabs; skeletons.
  - [ ] Bottom bar covers the end of some screens.
- [x] V.4 Second recording (4:27): mission rewards for every player (051), Arabic dots and fonts, one list of sections with a back button everywhere, equal pictures on Home, stores in sight.
- [x] V.5 Consistency pass: dark academy and training, clear names on the tactical map, bottom space, draft fit and tags, Arabic patch summary, reaction game look.
- [x] V.6 Real content: own questions for all 134 heroes, mosaic Home, meta page, patch news in Community, no samples in installed versions.
- [x] V.7 Home as a game lobby: arena stage with the player's character, mode posters, quick tools, meta banner.
- [x] V.8 Wave 2 cosmetics (054), four-collection style shop, one player look on Home, profile and shop.
- [ ] V.3 Additions
  - [x] Shared links (hero, player, post) open an https page with a picture card and a button into the app. Opening the app straight from the link (Android App Links) needs a new APK.
  - [x] First-run steps for new players: rank, roles, favourite heroes; Home, the tier list and hero stats use them.
  - [x] Live tier list from official statistics with date and rank filter.
  - [ ] Retribution game: real art, sound and vibration, whole board on one screen, weekly leaderboard checked by the server.
  - [ ] Useful empty screens (tournaments, partner stores, teams).

### Phase 4 — Heroes, meta & game data
- [ ] 4.1 Game Data Pipeline: per-patch import of heroes / items / emblems, review and approval before publish, rollback, source + date on every number.
- [ ] 4.2 Data completeness for every hero and item, with an automatic gaps report.
- [ ] 4.3 Win / pick / ban rates with source and date (never shown as official), tier lists.
- [ ] 4.4 Synergies, roles and per-hero patch history.
- [ ] 4.5 Splash art and skins from Supabase Storage with caching and fallbacks (never in the APK or store graphics).
- [ ] 4.6 Admin meta editor (changes reach the app without a build).
- [ ] 4.7 Content: guides for 40 heroes, notes for 50 items, reasons for 100 counters.

### Phase 4B — Academy (owner request 2026-12-24)
- [x] 4B.1 Map, 12 lessons with quizzes, last-hit trainer with a server-scored leaderboard, 5 roles, glossary, Pro (migration 042).
- [x] 4B.3 Retribution trainer (10 levels with a skill) and animated map plays (5). Next: a leaderboard scored by the server.
- [ ] 4B.2 Role and lesson artwork (missing from the owner's ZIP), English text, Pro sold through Google Play.

### Phase 4D — Games arena (owner request 2026-12-25)
- [x] 4D.1 Arena with shadow, speed counter, reaction, memory, daily wheel and chest; prizes decided by the server (migration 047); admin page. Phone check still needed.
- [x] 4D.2 Skill quiz, with prizes (053).
- [x] 4D.3 Guess the item from its passive, instead of the voice game (owner decision 2026-12-25).

### Phase 4E — Hero mastery plans (owner request 2026-12-25)
- [x] 4E.1 `HeroMasterySchema`, check script, 10 heroes (Tigreal, Franco, Chou, Saber, Gusion, Ling, Eudora, Angela, Miya, Lesley) and the "خطة الاحتراف" tab.
- [ ] 4E.2 A pro player reviews the 10 plans (`expertReviewed`), then the other heroes.
- [x] 4E.3 Level test per hero: see 4F.2.

### Phase 4F — Tactical draft, hero tests and the animated map (owner request 2026-12-25)
- [x] 4F.1 Draft assistant rates by team needs, synergy, lane matchups and win condition; win rates only break ties.
- [x] 4F.2 Five-situation level test for every hero, saved to the profile, with drills from the mastery plan (migration 048).
- [x] 4F.3 `TacticalMapSimulator` and 12 animated situations, with XP and Coins decided by the server.
- [ ] 4F.4 A pro player reviews `traits.ts`, the 12 situations and the 312 questions; then more situations and more heroes with their own questions.
- [ ] 4F.5 Free chat with a language model (needs an API key on the server, a monthly budget and the owner's approval).

### Phase 4G — Interactive profile and the shadow warrior (owner request 2026-12-25)
- [x] 4G.1 Shadow warrior on a living rune circle with six slots (helmet, armor, weapon, wings, aura, frame), six rarities from common to SSSR, layers ready for animated pictures (`layerAssetUrl`, `animationConfig`).
- [x] 4G.2 48 items unlocked by level, missions, streak and achievements, or bought with earned Coins; claimed through `claim_cosmetic` (migrations 049, 050), shown on the public player card.
- [x] 4G.3 Moving covers and name styles with instant try-on; admin can set the unlock requirement and a layer picture.
- [x] 4G.5 `ItemUpgradeVFX`: looks for +1 to +10, with a review strip hidden in the public release. Look only; no upgrade is stored.
- [x] 4G.6 Ten evolution stages from the owner's `moba_pro_profile_evolution` pack: assets on three sheets, registry, stage effects, cover, frame and name by stage, stage switcher hidden in the public release. Look only; no stage is stored.
- [ ] 4G.8 Owner decides how a player reaches a stage (level, gear or missions); then it is stored and checked on the server.
- [x] 4G.7 Free mix (owner wish 2026-12-25): any stage's helmet, armor, weapon and wings on one body, each with its own upgrade look. `LayeredCharacterAvatar` draws transparent layers cut from the owner's cards. Preview only.
- [ ] 4G.9 Store each piece's upgrade level (+1 to +10) on the server; the owner decides its price or condition.
- [x] 4G.10 Character skins, wave 1: five skins, five frames, five nameplates and five badges in the style shop (049 types, migration 052).
- [x] 4G.10 Moving skins (`liveVideoUrl`, animated WebP) on the profile, the shop and Home.
- [x] 4G.11 Real video skins (mp4) in app 1.2.0 with `expo-video` (owner agreed 2026-12-25). Still to do: try it on a real phone.
- [ ] 4G.4 Check smoothness and battery on a real phone.

### Phase 4C — Protection and income (owner request 2026-12-25)
- [x] 4C.1 Pro content on the server, rewarded-ads backend, avatar list closed, analytics flood limit (migration 043, live).
- [ ] 4C.2 Private repository; hardened Android build tested on a phone.
- [ ] 4C.3 AdMob adapter, consent, first ad-unlockable items.
- [ ] 4C.4 Pro subscription through Google Play Billing, with server verification.
- [ ] 4C.5 Play Integrity for purchases and rewards.

### Phase 5 — Draft
- [ ] 5.0 Split the Draft screen (516 lines).
- [ ] 5.1 Composition analysis (damage, CC, durability, mobility, teamfight) with a radar chart; no full re-render per pick.
- [ ] 5.2 Counter and synergy analysis between both teams.
- [ ] 5.3 Every recommendation explained in Arabic and English.
- [ ] 5.4 Save / share drafts and draft history.
- [ ] 5.5 AI layer through an Edge Function (no keys in the app), timeout and fallback to the rules engine.
- [ ] 5.6 Recommendation quality: helpful / not helpful feedback and acceptance rate.
- [x] 5.x Draft brain (owner request 2026-12-24): official win / pick / ban rates, matchups and duos, 1,000 simulated drafts per question, both teams' bans, "why this ban?", replacements for a banned hero, bundled statistics for offline use.
- [ ] 5.y Pro-match drafts: needs approved LiquipediaDB API access (their terms forbid reading the pages automatically). Owner applies at liquipedia.net/api.

### Phase 6 — Community & safety (safety first)
- [ ] 6.1 Block, report, mute, content review, admin reports dashboard, posting limits, image checks.
  - [x] 6.1a Block (both ways), reports on players / LFG posts / teams with the text kept, admin reports page, real player names (migration 039).
  - [x] 6.1c Apply to a team, invite a player, answer in the app, two-day posts (migration 057, waits for the owner's yes).
  - [ ] 6.1d Chat: messages between players who follow each other or share a team, one message request from others, reports and blocks.
  - [x] 6.1b Posting mute and daily posting limits (migration 044).
  - [ ] 6.1c Image checks (today: reports and admin review only).
- [ ] 6.2 Friends (mutual follows) and follow.
- [ ] 6.3 Find players by rank / role / main hero / language / play times; squads and friend invites.
- [ ] 6.4 Posts, comments, reactions, pagination, realtime.
  - [x] 6.4a Community hub: comics and memes with review before publishing, likes, comments, shares, views counted per player (migration 046). Phone check still needed.
- [ ] 6.5 Reputation computed from real behaviour (match attendance, upheld reports, sportsmanship), never open voting.
- [ ] 6.6 Direct messages between friends only, who-can-message-me, report a message, stricter rules for under-18 players.
- [ ] 6.7 Creator pages, stream schedule, videos.
  - [x] 6.7a Live strip and YouTube guides by hero and patch, managed from the admin page; videos tab on the hero page.
  - [ ] 6.7b Live status and viewer numbers read automatically (needs a YouTube Data API key; today an admin enters them).

### Phase 7 — Monetization & launch
- [ ] 7.0 Google Play Console account and service account (owner).
- [ ] 7.1 Real Google Play Billing + server receipt verification.
- [ ] 7.2 PLUS subscription (looks and comfort, no competitive advantage).
- [ ] 7.3 Cosmetics store: categories, previews, seasonal offers.
  - [x] 7.3a Live catalogue (migration 038) and admin shop page (add, edit, price, show / hide).
- [ ] 7.4 Restore purchases and manage subscriptions in the app.
- [ ] 7.5 Payment and refund tests (RTDN).
- [ ] 7.6 Privacy policy, terms of use, Data Safety.
  - [x] 7.6a Public pages `/legal/privacy`, `/legal/terms`, `/legal/delete-account` (AR + EN), linked from sign-up and Settings; account deletion removes uploaded files (migration 040).
  - [ ] 7.6b Owner: legal review, Data Safety form in Play Console.
- [ ] 7.7 Launch and success metrics (installs, retention, subscriptions, crashes).

### Admin & operations (grows every phase)
Phase 1 users + statistics · Phase 2 XP and achievements (done) · Phase 3 tournaments, results, disputes, prizes, sponsors, organizers · Phase 4 game data and meta · Phase 6 reports and moderation · Phase 7 purchases, subscriptions, revenue · always: notifications (done).

### After launch
Academy, paid coaching, creator revenue share, ELITE tier, clans / guilds — each needs legal and payment review first.

## Risks to keep in view
- **Moonton IP:** bundled icons and imported reference data can lead to a takedown or Play rejection; keep the disclaimer, never use splash art or skins in store graphics, and be ready to swap to original art.
- **Play policy:** any link or button to an outside payment for digital goods inside the Play build can get the app removed. Partner offers must stay physical goods / third-party services.
- **Data freshness:** reference data is tied to patch 2.2.23; every game patch needs an import and a new snapshot.
