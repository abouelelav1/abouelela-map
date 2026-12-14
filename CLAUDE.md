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

## Autonomous Execution Rules
1. Complete ONLY ONE unchecked `[ ]` task from `TASKS.md` per session.
2. Never leave placeholder screens, `TODO` stubs, or broken imports.
3. Before finishing a task, run `npx tsc --noEmit` in the affected app(s) and fix all TypeScript errors.
4. Mark the completed task as `[x]` in `TASKS.md`, append a concise summary to `PROGRESS.md`, and run `git add -A && git commit -m "feat: <task title>"`.
