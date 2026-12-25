const ARABIC = /[\u0590-\u08FF\uFB1D-\uFEFC]/;

/**
 * Keeps numbers and symbols in reading order inside Arabic screens: without it "0 / 2" is drawn as
 * "2 / 0" and "+25 XP" as "25 XP+". Text that holds Arabic letters is left to flow right to left.
 */
export function keepLtr(text: string): string {
  return text && !ARABIC.test(text) ? `\u2066${text}\u2069` : text;
}
