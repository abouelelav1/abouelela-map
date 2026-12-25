import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fontSize, fontWeight, gradients, spacing, tactical } from '@/theme';

import { Text } from './AppText';
import { ChamferBox } from './ChamferBox';

interface GradientButtonProps {
  label: string;
  /** Omit to render a purely visual button inside an already-pressable parent (no nested buttons). */
  onPress?: () => void;
  /** `primary` and `gold` are both the forged-gold action; `ghost` is the steel secondary one. */
  variant?: 'primary' | 'gold' | 'ghost';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

const STEEL = [tactical.gunmetalLight, tactical.gunmetalDeep] as const;

export function GradientButton({ label, onPress, variant = 'primary', style, disabled }: GradientButtonProps) {
  const ghost = variant === 'ghost';
  const face = (
    <ChamferBox cut={9} fill={ghost ? STEEL : gradients.forgedGold} stroke={ghost ? tactical.steelLight : tactical.goldBright} style={styles.base}>
      <Text style={[styles.text, ghost && styles.ghostText]}>{label}</Text>
    </ChamferBox>
  );
  if (!onPress) {
    return (
      <View style={style} importantForAccessibility="no-hide-descendants">
        {face}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      {face}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 46, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 3, alignItems: 'center', justifyContent: 'center' },
  text: { color: tactical.gunmetalDeep, fontSize: fontSize.sm, fontWeight: fontWeight.black, textAlign: 'center' },
  ghostText: { color: '#F8FAFC', fontWeight: fontWeight.bold },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
