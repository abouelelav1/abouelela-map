# ABOUELELA MAP

Independent companion platform for **Mobile Legends: Bang Bang** — not affiliated with or endorsed by Moonton.

## Monorepo layout

| Path | What |
| --- | --- |
| `apps/mobile` | Android app — React Native, Expo SDK 58, Expo Router, TypeScript (strict) |
| `apps/admin` | Next.js admin dashboard (Phase 4) |
| `packages/shared` | Shared TypeScript types, Zod schemas, constants and seed data |
| `supabase` | PostgreSQL migrations and RLS policies |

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
