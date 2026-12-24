# Seed dataset (`mlbb-seed.json`)

Offline game knowledge bundled into the mobile app (data version 6, schema version 2).

- Shape: `gameDatasetSchema` in `src/schemas.ts` (same shape as Supabase `data_versions.payload`).
- Every record carries `dataSource` (`editorial` or `reference`) and `gameVersionId`.
- All user-facing text is bilingual `{ "en": "...", "ar": "..." }`; English game terms stay in Latin script inside Arabic.
- Editorial entries are written in-house by the MOBA PRO team; reference entries are game facts imported via `scripts/import-game-facts.ts` with draft Arabic translations under `packages/shared/seed/translations/ar/`.

Contents: 134 heroes (12 full editorial + 122 reference facts), 545 hero skills, 745 hero counter relationships (33 editorial + 712 reference), 104 items (28 editorial + 76 reference) with 29 component recipes, 6 emblems with talents, 12 battle spells, 133 builds (12 editorial), and 5 lane guides.
