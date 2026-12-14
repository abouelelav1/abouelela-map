# Seed dataset (`mlbb-seed.json`)

Editorial baseline game knowledge bundled into the mobile app for offline use (data version 1).

- Shape: `gameDatasetSchema` in `src/schemas.ts` (same shape as Supabase `data_versions.payload`).
- Every record carries `dataSource` (`editorial` here) and `gameVersionId`.
- All user-facing text is bilingual `{ "en": "...", "ar": "..." }`; English game terms stay in Latin script inside Arabic.
- Values are approximate guidance written by the ABOUELELA MAP team — **not** official Moonton data or live player statistics.

Contents: 12 heroes (2 per role) with 4 skills each, 33 counter relationships with reasons/key skills/items/mistakes,
28 items (20 core + 8 components) with component recipes, 6 emblems with talents, 10 battle spells and 12 editorial builds.
