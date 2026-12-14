import { Ionicons } from '@expo/vector-icons';
import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { forwardChevron } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';

type IconName = keyof typeof Ionicons.glyphMap;

interface FeatureLinkCardProps {
  title: string;
  description: string;
  icon: IconName;
  accent?: string;
  /** When omitted the feature is shown as "coming soon" and is not pressable. */
  href?: Href;
}

export function FeatureLinkCard({ title, description, icon, accent = colors.primary, href }: FeatureLinkCardProps) {
  const { t } = useTranslation();
  const disabled = !href;

  const body = (
    <Pressable
      disabled={disabled}
      accessibilityRole={disabled ? 'text' : 'link'}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${accent}26`, borderColor: `${accent}55` }]}>
        <Ionicons name={icon} size={22} color={accent} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description} numberOfLines={2}>
          {description}
        </Text>
      </View>
      {disabled ? (
        <View style={styles.soonBadge}>
          <Text style={styles.soonText}>{t('common.comingSoon')}</Text>
        </View>
      ) : (
        <Ionicons name={forwardChevron()} size={18} color={colors.textSecondary} />
      )}
    </Pressable>
  );

  return href ? (
    <Link href={href} asChild>
      {body}
    </Link>
  ) : (
    body
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  pressed: { backgroundColor: colors.surfaceAlt },
  disabled: { opacity: 0.72 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xxs },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  description: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  soonBadge: {
    backgroundColor: colors.goldMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  soonText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
});
