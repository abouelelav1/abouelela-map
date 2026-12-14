import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from './AppText';

interface EffectivenessBarProps {
  /** 0–100 */
  value: number;
  label?: string;
  showValue?: boolean;
  height?: number;
}

export function effectivenessColor(value: number): string {
  if (value >= 80) return colors.success;
  if (value >= 65) return colors.goldHighlight;
  if (value >= 50) return colors.primaryHover;
  return colors.textSecondary;
}

export function effectivenessLabelKey(value: number) {
  if (value >= 80) return 'ui.effectiveness.hard' as const;
  if (value >= 65) return 'ui.effectiveness.strong' as const;
  if (value >= 50) return 'ui.effectiveness.situational' as const;
  return 'ui.effectiveness.weak' as const;
}

/** Animated 0–100 bar; fills from the reading start edge in both LTR and RTL. */
export function EffectivenessBar({ value, label, showValue = true, height = 8 }: EffectivenessBarProps) {
  const { t } = useTranslation();
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const progress = useRef(new Animated.Value(0)).current;
  const color = effectivenessColor(clamped);

  useEffect(() => {
    Animated.timing(progress, { toValue: clamped, duration: 500, useNativeDriver: false }).start();
  }, [clamped, progress]);

  const width = progress.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? t('ui.effectivenessLabel')}
      accessibilityValue={{ min: 0, max: 100, now: clamped, text: `${clamped}% — ${t(effectivenessLabelKey(clamped))}` }}
    >
      {label || showValue ? (
        <View style={styles.header}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {showValue ? (
            <Text numeric style={[styles.value, { color }]}>
              {clamped}
              <Text numeric style={styles.unit}>/100</Text>
            </Text>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.track, { height, borderRadius: height / 2 }]}>
        <Animated.View style={[styles.fill, { width, backgroundColor: color, borderRadius: height / 2 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  value: { fontSize: fontSize.md, fontWeight: fontWeight.black },
  unit: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: fontWeight.regular },
  track: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', flexDirection: 'row' },
  fill: { height: '100%' },
});
