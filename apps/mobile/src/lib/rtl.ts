import { I18nManager, type TextStyle, type ViewStyle } from 'react-native';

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

export function isRTL(): boolean {
  return I18nManager.isRTL;
}

/** Horizontally-directional icons (chevrons, arrows) must be mirrored in RTL. */
export function directionalIconStyle(): ViewStyle {
  return I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : {};
}

/** Name of the "forward" chevron for the current direction. */
export function forwardChevron(): 'chevron-forward' | 'chevron-back' {
  // Icon fonts are never mirrored by React Native, so pick the glyph explicitly.
  return I18nManager.isRTL ? 'chevron-back' : 'chevron-forward';
}

/** Text that should start at the reading edge regardless of direction. */
export const startAlignedText: TextStyle = { textAlign: 'left', writingDirection: I18nManager.isRTL ? 'rtl' : 'ltr' };

/** A row that follows the reading direction (RN already flips `row` in RTL). */
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
