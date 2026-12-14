import { Ionicons } from '@expo/vector-icons';
import type { Item } from '@abouelela/shared';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { ITEM_CATEGORY_VISUALS } from './itemVisuals';

interface ItemIconProps {
  item: Pick<Item, 'category' | 'tier'>;
  size?: number;
}

export function ItemIcon({ item, size = 44 }: ItemIconProps) {
  const visual = ITEM_CATEGORY_VISUALS[item.category];
  return (
    <View
      style={[
        styles.icon,
        {
          width: size,
          height: size,
          borderColor: item.tier === 3 ? colors.gold : `${visual.color}66`,
          backgroundColor: `${visual.color}1F`,
        },
      ]}
    >
      <Ionicons name={visual.icon} size={size * 0.5} color={visual.color} />
    </View>
  );
}

interface ItemTileProps {
  item: Item;
  onPress?: () => void;
  /** `tile` = square grid cell, `row` = list row with category and price, `chip` = tiny inline slot. */
  variant?: 'tile' | 'row' | 'chip';
  /** Small number shown on the icon, e.g. the build slot or component quantity. */
  badge?: string;
  style?: StyleProp<ViewStyle>;
}

export function ItemTile({ item, onPress, variant = 'tile', badge, style }: ItemTileProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const name = l(item.name);
  const a11y = `${name}, ${t(`itemCategory.${item.category}`)}, ${t('ui.gold', { price: item.price })}`;

  const icon = (size: number) => (
    <View>
      <ItemIcon item={item} size={size} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );

  const price = (
    <View style={styles.price}>
      <View style={styles.coin} />
      <Text style={styles.priceText}>{item.price}</Text>
    </View>
  );

  const common = {
    onPress,
    disabled: !onPress,
    accessibilityRole: onPress ? ('button' as const) : undefined,
    accessibilityLabel: a11y,
  };

  if (variant === 'chip') {
    return (
      <Pressable {...common} style={({ pressed }) => [styles.chip, pressed && styles.pressed, style]}>
        {icon(40)}
        <Text style={styles.chipName} numberOfLines={2}>
          {name}
        </Text>
      </Pressable>
    );
  }

  if (variant === 'row') {
    return (
      <Pressable {...common} style={({ pressed }) => [styles.row, pressed && styles.pressed, style]}>
        {icon(48)}
        <View style={styles.rowBody}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {t(`itemCategory.${item.category}`)} · {t('ui.tierLevel', { tier: item.tier })}
          </Text>
        </View>
        {price}
      </Pressable>
    );
  }

  return (
    <Pressable {...common} style={({ pressed }) => [styles.tile, pressed && styles.pressed, style]}>
      {icon(52)}
      <Text style={[styles.name, styles.center]} numberOfLines={2}>
        {name}
      </Text>
      {price}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { borderRadius: radius.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -6,
    end: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: colors.text, fontSize: 10, fontWeight: fontWeight.bold },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  rowBody: { flex: 1, gap: spacing.xxs },
  chip: { width: 64, alignItems: 'center', gap: spacing.xs },
  chipName: { color: colors.textSecondary, fontSize: 10, textAlign: 'center' },
  pressed: { opacity: 0.8 },
  name: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  center: { textAlign: 'center' },
  meta: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  price: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  coin: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold, borderWidth: 1.5, borderColor: colors.goldHighlight },
  priceText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
});
