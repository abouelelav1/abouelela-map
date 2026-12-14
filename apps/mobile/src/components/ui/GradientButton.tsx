import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';
import { Text } from './AppText';

interface GradientButtonProps {
  label: string;
  /** Omit to render a purely visual button inside an already-pressable parent (no nested buttons). */
  onPress?: () => void;
  variant?: 'primary' | 'gold' | 'ghost';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

export function GradientButton({ label, onPress, variant = 'primary', style, disabled }: GradientButtonProps) {
  if (!onPress) {
    return (
      <View style={[variant === 'primary' && shadow.glow, style]} importantForAccessibility="no-hide-descendants">
        <LinearGradient
          colors={variant === 'gold' ? gradients.gold : gradients.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.base}
        >
          <Text style={[styles.text, variant === 'gold' && styles.goldText]}>{label}</Text>
        </LinearGradient>
      </View>
    );
  }
  if (variant === 'ghost') {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        style={({ pressed }) => [styles.base, styles.ghost, pressed && styles.pressed, style]}
      >
        <Text style={styles.ghostText}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [variant === 'primary' && shadow.glow, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      <LinearGradient
        colors={variant === 'gold' ? gradients.gold : gradients.primary}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.base}
      >
        <Text style={[styles.text, variant === 'gold' && styles.goldText]}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  goldText: { color: colors.background },
  ghost: { borderWidth: 1, borderColor: colors.border, backgroundColor: 'rgba(20,18,34,0.6)' },
  ghostText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
