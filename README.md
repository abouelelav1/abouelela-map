# MOBA PRO

Independent companion platform for **Mobile Legends: Bang Bang** — not affiliated with or endorsed by Moonton.

## Monorepo layout

| Path | What |
| --- | --- |
| `apps/mobile` | Android app — React Native, Expo SDK 58, Expo Router, TypeScript (strict) |
| `apps/admin` | Next.js admin dashboard |
| `packages/shared` | Shared TypeScript types, Zod schemas, constants and seed data |
| `supabase` | PostgreSQL migrations, RLS policies, DB tests and Edge Functions |

## Prerequisites

- **Node.js `>=22.13`** (pinned in `.nvmrc`; CI uses Node 22). The test tooling needs `node:sqlite`
  (Node 22.5+) and Node's built-in `--test` glob expansion, so Node 20 cannot run the suites.
- npm 10+.

## Getting started

```bash
npm install
cp .env.example apps/mobile/.env              # public Supabase URL + anon key
cp apps/admin/.env.example apps/admin/.env.local   # only needed for the admin dashboard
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
