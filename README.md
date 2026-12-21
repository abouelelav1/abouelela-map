# MOBA PRO

Independent companion platform for **Mobile Legends: Bang Bang** — not affiliated with or endorsed by Moonton.

## Monorepo layout

| Path | What |
| --- | --- |
| `apps/mobile` | Android app — React Native, Expo SDK 58, Expo Router, TypeScript (strict) |
| `apps/admin` | Next.js admin dashboard |
| `packages/shared` | Shared TypeScript types, Zod schemas, constants and seed data |
| `supabase` | PostgreSQL migrations, RLS policies, DB tests and Edge Functions |

## Getting started

```bash
npm install
cp .env.example apps/mobile/.env   # fill in the public Supabase URL + anon key
npm run mobile
```

Type-check every workspace:

```bash
npm run typecheck
```

Design tokens live in `apps/mobile/src/theme/theme.ts` (dark Gaming Premium palette).

Run every check CI runs:

```bash
npm run validate-seed
npm run typecheck
npm --workspace @abouelela/mobile run test
npm --workspace @abouelela/admin run test
npm run test:db
```

## Documents

| File | Purpose |
| --- | --- |
| `HANDOFF.md` | **Start here** — full handoff in Arabic: what's done, where everything lives, how to continue |
| `CLAUDE.md` | Project rules, architecture and owner decisions |
| `ROADMAP.md` | Current status, known gaps and the development plan |
| `PROGRESS.md` | History of finished work |
| `RELEASE_CHECKLIST.md` | Android / Google Play release steps |
| `ASSETS_NEEDED.md` | Generated list of image slots |
