import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from './AppText';

type IconName = keyof typeof Ionicons.glyphMap;

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Use `danger` for error states. */
  tone?: 'neutral' | 'danger';
}

export function EmptyState({ icon = 'file-tray-outline', title, message, actionLabel, onAction, tone = 'neutral' }: EmptyStateProps) {
  const accent = tone === 'danger' ? colors.danger : colors.gold;
  return (
    <View style={styles.wrap} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <View style={[styles.iconWrap, { backgroundColor: `${accent}1F`, borderColor: `${accent}55` }]}>
        <Ionicons name={icon} size={28} color={accent} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { backgroundColor: accent }, pressed && styles.pressed]}
        >
          <Text style={[styles.buttonText, tone !== 'danger' && { color: colors.background }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl, gap: spacing.md },
  iconWrap: { width: 64, height: 64, borderRadius: 32, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'center' },
  message: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center', lineHeight: 20 },
  button: { marginTop: spacing.xs, borderRadius: radius.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.md - 2 },
  pressed: { opacity: 0.85 },
  buttonText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
