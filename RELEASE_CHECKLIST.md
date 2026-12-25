# MOBA PRO — Android Release & Google Play Checklist (v1.0)

## 1. Pre-Build Code & Data Verification
- [ ] Run `npm run typecheck` — zero TypeScript errors across `packages/shared`, `apps/mobile`, and `apps/admin`.
- [ ] Run `npm test` — all mobile, admin, and shared unit tests pass.
- [ ] Run `npm run test:db` — all Supabase PostgreSQL migration & RLS assertions pass.
- [ ] Run `npx tsx scripts/validate-seed.ts` — `packages/shared/seed/mlbb-seed.json` passes Zod schema, foreign-key, duplicate, and AR/EN checks.
- [ ] Run `npm --workspace @abouelela/mobile run assets:check` — `localAssets.generated.ts` and `ASSETS_NEEDED.md` match files on disk.
- [ ] Confirm `raw-mlbb-assets/` is NOT committed and never bundled directly in the APK (only compressed WebP icons in `apps/mobile/assets/game/`).

## 2. Environment & Secrets Security
- [ ] Confirm `apps/mobile/.env` (and EAS Secrets) contain ONLY:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Confirm `SUPABASE_SERVICE_ROLE_KEY` is **never** present in `apps/mobile` or any `EXPO_PUBLIC_*` / `NEXT_PUBLIC_*` variable.
- [ ] Confirm Supabase production project has all migrations (`001` through latest) applied and RLS enabled on every table.
- [ ] Confirm `apps/admin` is deployed separately with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` only, and initial `super_admin` row exists in `admin_roles`.

## 3. Android App Configuration (`apps/mobile/app.json` & `eas.json`)
- [ ] `expo.android.package` is set to `com.mobapro.app` (matches Google Play Console application ID).
- [ ] `expo.version` (`1.0.0`) and `android.versionCode` incremented for every Play upload (`autoIncrement: true` in `eas.json` production profile).
- [ ] App icon, Android adaptive icon, and splash screen verified from `assets/images/app-icon.jpg` with dark obsidian `#09090F` background.
- [ ] Permissions kept minimal (`android.permissions` free of unnecessary camera/location/contacts permissions).
- [ ] `supportsRTL: true` enabled in `expo-localization` plugin and `extra.supportsRTL`.

## 4. Offline & Bilingual QA (Physical Android Device)
- [ ] Fresh install with Airplane Mode ON: Welcome → Continue as Guest → Home, Heroes (133), Hero Details, Counters, Items (104), Emblems, Battle Spells (12), Lane Guides, Builds, and Draft Assistant all load cleanly from offline SQLite.
- [ ] Switch language Arabic (RTL) ↔ English (LTR) and verify:
  - No clipped text, overlapping badges, or reversed icons.
  - English game terms (EXP Lane, Gold Lane, Magic Damage, Cooldown, etc.) remain legible inside Arabic text.
  - Arabic search handles hamza/yaa/diacritics cleanly.
- [ ] Test Guest mode vs. Signed-in mode (register, login, edit profile, save build locally → sync to Supabase).
- [ ] Confirm no console errors or crashes on cold start and background/foreground resume.

## 5. Preview APK Build (Internal Testing)
GitHub → Actions → **Build APK** → Run workflow:
- `github` (default) builds on GitHub's machine; the APK is under "Artifacts" at the bottom of the run, for 7 days. It does not go through Expo's build servers.
- `expo` builds on Expo's servers (free plan: 15 Android builds a month) and gives a link on expo.dev.

Both use the same signing key, kept by Expo, so the APK installs over the old one. From a computer: `cd apps/mobile && npx eas build --platform android --profile preview`.
- [ ] Install the generated `.apk` on at least 2 Android devices (including a mid-range screen ~360dp width).
- [ ] Verify APK size is reasonable (game icons ~3.6 MB; no hero splash art or HD skins bundled).

## 6. Production AAB Build & Google Play Submission
```bash
cd apps/mobile
npx eas build --platform android --profile production
```
- [ ] Upload the `.aab` to Google Play Console → **Internal Testing** track first, then promote to Closed/Production.
- [ ] Store listing includes:
  - Clear **independent & unofficial** disclaimer (not affiliated with Moonton).
  - Privacy Policy URL: `https://abouelela-map.vercel.app/legal/privacy`. Account deletion URL: `https://abouelela-map.vercel.app/legal/delete-account`.
  - The contact address is `CONTACT_EMAIL` in `apps/admin/src/features/legal/content.ts`. Have someone qualified review both texts.
  - Data Safety form filled from the policy. Guests are **not** "no data": usage events are sent with a random install id.
  - When a feature changes what is collected or kept, update `apps/admin/src/features/legal/content.ts` and raise `LEGAL_VERSION`.
  - Content rating questionnaire completed.
  - Arabic (`ar`) and English (`en-US`) store descriptions, feature graphic, and phone screenshots (AR + EN).
- [ ] **IP / Artwork Review**: Confirm owner decision on game-pack icons vs. original artwork in `ASSETS_NEEDED.md` before public Play Store launch.

## OTA updates (automatic)
1. expo.dev → Account settings → **Access tokens** → create a token (e.g. `github-ci`).
2. GitHub → repo **Settings → Secrets and variables → Actions → New repository secret**: name `EXPO_TOKEN`, value = the token.
3. EAS environment variables `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` must exist for the `preview` (and later `production`) environment.
4. From then on every green push to `main` that touches the app publishes to the `preview` channel. Phones running a preview build with the same app version download it on launch and apply it on the next launch.
5. Native changes (new native library, native config in `app.json`, version bump) are not OTA: run `eas build` instead.

## Push notifications & crash reporting
1. Build a new APK after any native library change: `eas build --profile preview --platform android` (OTA cannot add native code). Also bump `expo.version` in `app.json` in the same change, so OTA updates with the new native code never reach older APKs (runtime policy `appVersion`).
2. Push: sign in on a real phone and allow notifications; a row appears in `push_tokens`. Send a test from the admin Notifications page; tapping it opens its route.
3. Sentry is on in installed builds (project `moba-pro/abouelela-map`; the public DSN is in `lib/sentry.ts`). Left: confirm an error from a real phone, and before launch add source maps (`SENTRY_AUTH_TOKEN` as a GitHub and EAS secret) so errors show real file names.

## Off-site backup (Google Drive)
`.github/workflows/offsite-backup.yml` runs daily and does nothing until these repository secrets exist (GitHub → Settings → Secrets and variables → Actions). Enter them on GitHub only, never in a chat or a file in the repository.
1. `BACKUP_DB_URL`: Supabase → Connect → **Session pooler** connection string, with the database password.
2. `BACKUP_PASSPHRASE`: 20+ random characters. Keep a copy somewhere safe outside GitHub: without it no backup can be opened.
3. `BACKUP_RCLONE_CONF`: install rclone on your computer, run `rclone config`, create a remote named `drive` (Google Drive, scope `drive.file`) with a separate Google account, then paste the text of the config file (`rclone config file` shows where it is).
4. Actions → Off-site backup → Run workflow, and check that a file appears in the `mobapro-backups` folder.
- Copies older than 7 days are deleted, as the privacy policy says. Uploaded images are not covered.
- Restore into an empty database: `BACKUP_PASSPHRASE=… scripts/backup/offsite.sh restore <file> <database url>`. Try it on a new Supabase project before launch: `auth` already has tables there, so the accounts need a data-only restore.

## Android versionCode (installing over an older APK)
Android refuses to install an APK whose `versionCode` is lower than the installed one ("App not installed"). Older preview APKs reached versionCode 4, so `app.json` now starts at 5. Raise `expo.android.versionCode` by 1 with every new build you will install over the previous one.

## Protection against copying and modified apps
- [ ] Owner: make the GitHub repository private (Settings → General → Danger Zone → Change visibility). While it is public, anyone can read the code, the guides and the Pro text, also in the history.
- [ ] Next Android build (versionCode 6): R8 code shrinking, no cleartext traffic, no device backup of app data, login session in the Android Keystore. Test it on a real phone first: R8 can break a native library in ways the web test cannot show.
- [ ] After the Google Play account exists: Play Integrity check on the server for purchases and tournament rewards; Play App Signing.
- [ ] Supabase → Authentication → enable leaked-password protection (may need a paid plan).
- What cannot be prevented: anything a phone displays can be copied. The rule is that nothing of value is decided or unlocked on the phone.

## Ads (AdMob)
- [ ] Owner: AdMob account, Android app, one rewarded ad unit.
- [ ] AdMob → Blocking controls: block gambling, alcohol, dating, adult / sexual, loans, astrology, politics and religion categories; ad content rating G. Review the ad review centre weekly: filters are not perfect.
- [ ] Deploy `admob-ssv` with JWT verification off; secret `ADMOB_REWARDED_UNITS`; paste its URL in the ad unit's server-side verification and press "Verify URL".
- [ ] Add the AdMob adapter (`setAdsService`) and the consent screen, then a new build. Update the privacy policy and the Play "Contains ads" and Data safety answers.
- [ ] Admin → Shop: set "how many ads" on the chosen items.
