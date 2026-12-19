# MOBA PRO — Security review (ROADMAP 1.7, 2026-12-19)

Scope: Supabase database (migrations 001–022), Edge Function, mobile app and admin dashboard.
Method: read every policy and SECURITY DEFINER function, then prove the important rules with
automated attack tests in `supabase/tests/rls.test.mjs` (they run in CI on every push).

## Result

| Area | Status |
| --- | --- |
| RLS on every table | ✅ enforced by a CI check (fails if any table has RLS off) |
| Keys | ✅ only the public anon key in the app / admin; `service_role` never in client code; the admin refuses to start with a service key; no `.env` committed |
| Money and rewards | ✅ players cannot change wallets, transactions, cosmetics, achievements, streaks or mission progress directly; all changes go through server functions that read prices and balances in the database |
| Roles | ✅ players cannot grant themselves admin; admin-only functions check `is_admin()` / `is_super_admin()` |
| SECURITY DEFINER functions | ✅ every one pins `search_path` (CI check); guests can call only an explicit allow-list (CI check) |
| Payments | ✅ Google Play only; tokens verified server-side by `verify-google-play-receipt` (caller's JWT checked), fulfilment by service role only |
| Private files | ✅ evidence bucket: owner upload, owner/admin read, admin delete |
| Moderation | ✅ suspension columns change only through the audited admin function; suspended players cannot earn, buy, follow, post or register |

## Fixed in migration 022

1. **Guest access to player functions.** 19 team / tournament / mission / support functions were still executable by guests (they refused inside, but the surface existed). Now signed-in users only.
2. **Achievement owners were public.** Anyone could list every player's internal user id through `user_achievements`. Now own rows or admins; public cards keep using `get_player_card()`.
3. **Notification tampering.** A player could rewrite the title, text or link of their own notifications (a fake "you won" screenshot from the official inbox). Players can now change the read status only.

## Attack tests added (all passing)

Raise own coins · write a wallet transaction · self-grant a cosmetic or achievement · self-promote to admin · notify another player · fake streak / mission progress · read audit log, raw analytics, other profiles, other wallets, other achievements · guests calling player functions · rewriting a notification. Plus the 021 suite: gifts by non-super-admins, deductions below zero, double-paid gift keys, revoking Play purchases, suspended players acting.

## Remaining risks and recommendations

| Risk | Level | Recommendation |
| --- | --- | --- |
| Mission events such as `open_hero` are reported by the app, so a modified app can complete those daily missions | Low (small, capped daily XP / Coins; Coins have no cash value) | Keep rewards small; move high-value missions to server events |
| Admin accounts protected by password / email code only | Medium | Turn on MFA for admin accounts in Supabase Auth; keep super_admin to 1–2 people |
| Leaked-password protection | Low | Enable "Leaked password protection" in Supabase Auth settings |
| Gmail SMTP sending limits (≈500 / day) | Operational | Move auth emails to a transactional provider (Resend / Brevo) before public launch |
| No automated off-site backup yet | Medium | ROADMAP 1.6 — daily backup to Google Drive |
| Analytics / offer-click spam | Low | Already rate-limited per install; review numbers before using them for sponsor billing |
