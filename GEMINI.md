# MOBA PRO — Rules for Gemini (visual identity)

Owner decision (2026-12-19): **Gemini owns the visual identity** of MOBA PRO. **Claude owns everything else** (data, logic, backend, security, tests, releases). Start with `GEMINI_BRIEF.md` (overview, screens, priorities), then read `CLAUDE.md` for the product, the design system colours and the non-negotiable rules.

## What Gemini owns
- `apps/mobile/src/theme/` — colours, gradients, type scale, spacing, radii, shadows, motion.
- `apps/mobile/src/components/ui/` — shared visual components (cards, buttons, badges, rings, frames, skeletons, banners, effects).
- `apps/mobile/src/components/cosmetics/` — how avatar frames, name colours and badges look.
- `apps/mobile/assets/images/` and the icon / artwork set (owner drop-ins, rank emblems, achievement badges, backgrounds).
- The **look** of every screen: styles, layout, animation (Reanimated), haptics, icons — inside the screen files and `features/*/` components.
- `apps/admin/src/app/globals.css` and the admin look.

## What Gemini must not change (send it to Claude instead)
- `supabase/` (migrations, RLS, Edge Functions, tests), `packages/shared/` (types, Zod schemas, seed data).
- `apps/mobile/src/domain/`, `services/`, `repositories/`, `db/`, `stores/`, `lib/`, and any `hooks.ts` / `use*.ts` file.
- What a screen shows or does: which data it loads, which route a button opens, form validation, error / empty / loading logic, analytics events. Keep every existing state (skeleton, empty, error, offline, guest) — restyle them, never remove them.
- `app.json`, `eas.json`, `package.json`, `package-lock.json`, `.github/`, i18n keys' meaning (wording polish is fine; add a key to **both** `ar.ts` and `en.ts`).
- New dependencies: ask Claude (native libraries need a new build and a version bump).

## How to work
1. One branch per task, named `ui/<short-name>`, from the latest `main`. Never push to `main`.
2. Push the branch; the owner sends the branch name to Claude, who reviews, merges and lets CI publish the OTA update.
3. **Never run `eas update` or `eas build` yourself.** Updates are published automatically from `main` by CI.
4. Before pushing: `npm run typecheck` and `npm run test -w apps/mobile` must pass.
5. Arabic (RTL) and English (LTR) must both look right; keep English game terms (EXP Lane, KDA, Buff/Nerf) readable inside Arabic text.
6. Accessibility: touch targets ≥ 44 px, text contrast ≥ 4.5:1, `accessibilityLabel` on icon-only buttons, and respect Reduce Motion (stop loops and long animations when it is on).
7. No Moonton / MLBB artwork redrawn or traced; hero art comes only from the owner's asset pack through `assetRegistry` / remote banners, with the existing disclaimer.

## Owner decision (2026-12-25)
Every screen follows the Compete style: cut-corner steel frames, gunmetal cards, forged gold for actions and selection, small radii. Purple only for the Draft button, rarity and role accents. The Academy keeps its own look.
