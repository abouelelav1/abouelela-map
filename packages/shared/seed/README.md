# Seed dataset (`mlbb-seed.json`)

Offline game knowledge bundled into the mobile app (data version 4, schema version 2).

- Shape: `gameDatasetSchema` in `src/schemas.ts` (same shape as Supabase `data_versions.payload`).
- Every record carries `dataSource` (`editorial` or `reference`) and `gameVersionId`.
- All user-facing text is bilingual `{ "en": "...", "ar": "..." }`; English game terms stay in Latin script inside Arabic.
- Editorial entries are written in-house by the ABOUELELA MAP team; reference entries are game facts imported via `scripts/import-game-facts.ts` with draft Arabic translations under `packages/shared/seed/translations/ar/`.

Contents: 133 heroes (12 full editorial + 121 reference facts), 541 hero skills, 214 hero counter relationships (33 editorial + 181 official matchups), 104 items (28 editorial + 76 reference) with component recipes, 6 emblems with talents, 12 battle spells, 12 editorial builds, and 5 lane guides.
