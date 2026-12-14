import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

const PulseContext = createContext<Animated.Value | null>(null);

/** Shares one looping pulse between every skeleton block underneath it. */
function SkeletonGroup({ children }: { children: ReactNode }) {
  const pulse = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <PulseContext.Provider value={pulse}>{children}</PulseContext.Provider>;
}

interface SkeletonBlockProps {
  width?: DimensionValue;
  height?: number;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBlock({ width = '100%', height = 12, rounded = radius.sm, style }: SkeletonBlockProps) {
  const pulse = useContext(PulseContext);
  return (
    <Animated.View
      style={[{ width, height, borderRadius: rounded, backgroundColor: colors.skeleton, opacity: pulse ?? 0.6 }, style]}
    />
  );
}

interface SkeletonCardProps {
  variant?: 'hero' | 'row' | 'item' | 'detail';
  style?: StyleProp<ViewStyle>;
}

/** Loading placeholder shaped like the content it replaces. */
export function SkeletonCard({ variant = 'row', style }: SkeletonCardProps) {
  let body: ReactNode;
  switch (variant) {
    case 'hero':
      body = (
        <View style={[styles.card, styles.tile, style]}>
          <SkeletonBlock width={64} height={64} rounded={32} />
          <SkeletonBlock width="70%" height={14} />
          <SkeletonBlock width="45%" height={10} rounded={radius.pill} />
        </View>
      );
      break;
    case 'item':
      body = (
        <View style={[styles.card, styles.tile, style]}>
          <SkeletonBlock width={52} height={52} rounded={radius.md} />
          <SkeletonBlock width="80%" height={12} />
          <SkeletonBlock width="40%" height={10} />
        </View>
      );
      break;
    case 'detail':
      body = (
        <View style={[styles.card, styles.detail, style]}>
          <SkeletonBlock width="50%" height={18} />
          <SkeletonBlock height={12} />
          <SkeletonBlock height={12} />
          <SkeletonBlock width="75%" height={12} />
        </View>
      );
      break;
    default:
      body = (
        <View style={[styles.card, styles.row, style]}>
          <SkeletonBlock width={52} height={52} rounded={26} />
          <View style={styles.rowBody}>
            <SkeletonBlock width="60%" height={14} />
            <SkeletonBlock width="35%" height={10} />
            <SkeletonBlock width="50%" height={10} rounded={radius.pill} />
          </View>
        </View>
      );
  }
  return <SkeletonGroup>{body}</SkeletonGroup>;
}

/** A stack (or grid) of skeleton cards announced once to screen readers. */
export function SkeletonList({
  count = 4,
  variant = 'row',
  columns = 1,
  accessibilityLabel,
}: {
  count?: number;
  variant?: SkeletonCardProps['variant'];
  columns?: number;
  accessibilityLabel?: string;
}) {
  const cells = Array.from({ length: count }, (_, i) => i);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={columns > 1 ? styles.grid : styles.stack}
    >
      {cells.map((i) => (
        <View key={i} style={columns > 1 ? { width: `${100 / columns - 2}%` } : undefined}>
          <SkeletonCard variant={variant} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md },
  tile: { alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowBody: { flex: 1, gap: spacing.sm },
  detail: { gap: spacing.md, padding: spacing.lg },
  stack: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
});
