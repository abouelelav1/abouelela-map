import { I18nManager, Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * RTL-safe layout helpers.
 *
 * React Native mirrors `flexDirection: 'row'`, `marginStart/End`, `paddingStart/End`,
 * `start/end` and `textAlign: 'left'` automatically once `I18nManager.isRTL` is true, so screens
 * should prefer those logical properties. These helpers cover the cases RN does not flip.
 */

/** Unicode First-Strong-Isolate wrappers keep Latin game terms ordered inside Arabic text. */
const LRI = '⁦';
const PDI = '⁩';

/** Wrap an English term (e.g. "EXP Lane", "KDA 5/1/7") so it stays legible inside Arabic. */
export function ltr(term: string): string {
  return `${LRI}${term}${PDI}`;
}

/** Right-to-left mark: forces an RTL paragraph even when Arabic text starts with an English term. */
export const RLM = '\u200F';

/** Prefix Arabic display text so mixed Arabic/English lines (e.g. "Void Projectile للتبطيء") keep RTL order. */
export function withBaseDirection(text: string, locale: string): string {
  if (locale !== 'ar' || text.length === 0 || text.startsWith(RLM)) return text;
  return `${RLM}${text}`;
}

/** Remove direction marks (e.g. before taking initials or comparing strings). */
export function stripDirectionMarks(text: string): string {
  return text.replace(/[\u200e\u200f\u2066-\u2069]/g, '');
}

export function isRTL(): boolean {
  // The web preview flips `document.dir` instead of the native layout direction.
  if (Platform.OS === 'web' && typeof document !== 'undefined') return document.documentElement.dir === 'rtl';
  return I18nManager.isRTL;
}

/** Horizontally-directional icons (chevrons, arrows) must be mirrored in RTL. */
export function directionalIconStyle(): ViewStyle {
  return isRTL() ? { transform: [{ scaleX: -1 }] } : {};
}

/** Name of the "forward" chevron for the current direction. */
export function forwardChevron(): 'chevron-forward' | 'chevron-back' {
  // Icon fonts are never mirrored by React Native, so pick the glyph explicitly.
  return isRTL() ? 'chevron-back' : 'chevron-forward';
}

/** Text that should start at the reading edge regardless of direction. */
export const startAlignedText: TextStyle = { textAlign: 'left', writingDirection: I18nManager.isRTL ? 'rtl' : 'ltr' };

/** A row that follows the reading direction (RN already flips `row` in RTL). */
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };

/**
 * Distances from the start and end sides of an absolutely placed view. Native follows `start` / `end`
 * by itself; the web build always reads them as left / right, so they are resolved here.
 */
export function edges({ start, end }: { start?: number; end?: number }): ViewStyle {
  if (Platform.OS !== 'web') return { ...(start === undefined ? null : { start }), ...(end === undefined ? null : { end }) };
  const [left, right] = isRTL() ? [end, start] : [start, end];
  return { ...(left === undefined ? null : { left }), ...(right === undefined ? null : { right }) };
}
