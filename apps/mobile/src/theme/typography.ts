/**
 * Font families (loaded in app/_layout.tsx).
 * - Cairo: every Arabic string and general UI text (its Latin glyphs pair well in English too).
 * - Rajdhani: numbers, tiers, prices, scores and English game terms (ULT, S1, KDA, META…).
 * Android ignores `fontWeight` for custom fonts, so each weight is its own family name.
 */
export const FONT_FAMILIES = {
  cairo: {
    '400': 'Cairo_400Regular',
    '500': 'Cairo_500Medium',
    '600': 'Cairo_600SemiBold',
    '700': 'Cairo_700Bold',
    '800': 'Cairo_800ExtraBold',
    '900': 'Cairo_900Black',
  },
  rajdhani: {
    '400': 'Rajdhani_500Medium',
    '500': 'Rajdhani_500Medium',
    '600': 'Rajdhani_600SemiBold',
    '700': 'Rajdhani_700Bold',
    '800': 'Rajdhani_700Bold',
    '900': 'Rajdhani_700Bold',
  },
} as const;

export type FontFace = keyof typeof FONT_FAMILIES;
type Weight = keyof (typeof FONT_FAMILIES)['cairo'];

const normalizeWeight = (weight: unknown): Weight => {
  if (weight === 'bold') return '700';
  if (weight === 'normal' || weight === undefined || weight === null) return '400';
  const n = Number(weight);
  if (!Number.isFinite(n)) return '400';
  if (n <= 400) return '400';
  if (n >= 900) return '900';
  return String(Math.round(n / 100) * 100) as Weight;
};

/** Resolves the concrete family for a face + CSS-like weight. */
export function fontFamilyFor(face: FontFace, weight: unknown): string {
  return FONT_FAMILIES[face][normalizeWeight(weight)];
}

/** Style helper for places that cannot use `<Text numeric>` (e.g. SVG text, TextInput). */
export const numericFont = (weight: unknown = '700') => ({ fontFamily: fontFamilyFor('rajdhani', weight) });
export const bodyFont = (weight: unknown = '400') => ({ fontFamily: fontFamilyFor('cairo', weight) });

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/;
/** True when the text, or any piece of it, holds Arabic letters. Nested elements style themselves. */
export function hasArabic(content: unknown): boolean {
  return Array.isArray(content) ? content.some(hasArabic) : typeof content === 'string' && ARABIC.test(content);
}

/**
 * Android puts the missing height half above and half below the letters, and Cairo's own box is 1.87 of
 * the size. Under 1.62 the dots of a final "ي" (0.44 below the line) are cut off.
 */
export const CAIRO_MIN_LINE = 1.65;

/** The line height to use: the asked one, but never too short for Cairo. */
export function lineHeightFor(fontFamily: string, fontSize: number | undefined, asked: number | undefined): number | undefined {
  if (!fontFamily.startsWith('Cairo') || typeof fontSize !== 'number') return asked;
  return Math.max(asked ?? 0, Math.ceil(fontSize * CAIRO_MIN_LINE));
}
