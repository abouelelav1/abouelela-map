import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import { forwardChevron } from '@/lib/rtl';
import { colors, fontSize, fontWeight, spacing } from '@/theme';
import { Text } from './AppText';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Accent bar colour (defaults to gold). */
  accent?: string;
}

export function SectionHeader({ title, subtitle, actionLabel, onAction, accent = colors.gold }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <LinearGradient colors={[accent, `${accent}33`]} style={styles.bar} />
      <View style={styles.text}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} style={styles.action}>
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Ionicons name={forwardChevron()} size={14} color={colors.goldHighlight} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2, minHeight: 18 },
  text: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
});
