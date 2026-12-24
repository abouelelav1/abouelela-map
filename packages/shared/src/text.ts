/**
 * Normalise text for accent/script-insensitive search in English and Arabic:
 * lower-case, strip Arabic diacritics/tatweel, unify alef / yaa / taa-marbuta forms
 * and collapse whitespace. Used to build and query the offline search index.
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // Latin accents
    .replace(/[ً-ٰٟـ]/g, '') // Arabic harakat, superscript alef, tatweel
    .replace(/[آأإٱ]/g, 'ا') // آ أ إ ٱ -> ا
    .replace(/ى/g, 'ي') // ى -> ي
    .replace(/ة/g, 'ه') // ة -> ه
    .replace(/ؤ/g, 'و') // ؤ -> و
    .replace(/ئ/g, 'ي') // ئ -> ي
    .replace(/ڤ/g, 'ف') // ڤ -> ف (not on most Arabic keyboards)
    .replace(/[⁦-⁩‎‏]/g, '') // bidi isolates / marks
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Deterministic JSON serialisation (object keys sorted recursively).
 * Postgres `jsonb` does not preserve key order, so dataset checksums are always computed
 * over this canonical form — by the admin publisher and by the mobile sync verifier.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = sortKeys(v);
    }
    return out;
  }
  return value;
}
