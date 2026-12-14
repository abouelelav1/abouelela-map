import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors, fontSize, fontWeight, radius } from '@/theme';
import { Text } from './AppText';

const TIER_COLORS: Record<string, string> = {
  S: colors.goldHighlight,
  A: colors.primaryHover,
  B: '#38BDF8',
  C: colors.textSecondary,
};

export function TierBadge({ tier }: { tier: string | null | undefined }) {
  const { t } = useTranslation();
  if (!tier) return null;
  const color = TIER_COLORS[tier] ?? colors.textSecondary;
  return (
    <View
      style={[styles.badge, { borderColor: color, backgroundColor: `${color}22` }]}
      accessibilityLabel={t('ui.tier', { tier })}
    >
      <Text numeric style={[styles.text, { color }]}>{tier}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  text: { fontSize: fontSize.sm, fontWeight: fontWeight.black },
});
