import type { CosmeticItem } from '@abouelela/shared';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';

import { keepLtr } from '@/lib/bidi';
import { colors, fontSize, fontWeight } from '@/theme';
import { bodyFont } from '@/theme/typography';

import { useLoop, useMotionAllowed } from './motion';

/** The player's name in his chosen style. The colour flows between two tones; the letters stay real text, so Arabic joins correctly. */
export function StyledName({ name, item, style }: { name: string; item?: CosmeticItem | null; style?: StyleProp<TextStyle> }) {
  const config = item?.previewConfig;
  const from = config?.stops?.[0] ?? config?.textColor ?? colors.text;
  const to = config?.stops?.at(-1) ?? from;
  const swing = useLoop(1800, useMotionAllowed() && Boolean(config?.animated), true);
  const flowing = useAnimatedStyle(() => ({ color: interpolateColor(swing.value, [0, 1], [from, to]) }));
  return (
    <Animated.Text style={[styles.name, bodyFont(fontWeight.black), config?.glow ? { textShadowColor: config.glow, textShadowRadius: 10 } : null, style, flowing]} numberOfLines={1}>
      {keepLtr(name)}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  name: { flexShrink: 1, fontSize: fontSize.xl, textAlign: 'left', textShadowOffset: { width: 0, height: 0 } },
});
