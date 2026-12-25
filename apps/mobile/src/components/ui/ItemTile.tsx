import { Ionicons } from '@expo/vector-icons';
import type { Item } from '@abouelela/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { resolveAsset } from '@/assets';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, glow, gradients, radius, spacing } from '@/theme';

import { GlowRing } from './GlowRing';
import { ITEM_CATEGORY_VISUALS } from './itemVisuals';
import { Text } from './AppText';

interface ItemIconProps {
  item: Pick<Item, 'category' | 'tier'> & { id?: string; iconUrl?: string | null };
  size?: number;
  /** Glowing frame (gold for tier-3 items, category colour otherwise). */
  glow?: boolean;
}

/**
 * Circular item icon in a glowing SVG frame. Shows the bundled `assets/images/items/<id>` file or a
 * licensed remote `iconUrl`; until one exists, the category glyph on a dark tinted gradient.
 */
export function ItemIcon({ item, size = 48, glow: withGlow = true }: ItemIconProps) {
  const visual = ITEM_CATEGORY_VISUALS[item.category];
  const final = item.tier === 3;
  const resolved = resolveAsset('item', item.id, item.iconUrl);
  const sourceKey = `${item.id ?? ''}:${item.iconUrl ?? ''}`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const showImage = resolved !== null && failedKey !== sourceKey;
  return (
    <GlowRing size={size} color={final ? glow.gold : visual.color} colorEnd={final ? glow.purple : undefined} glow={withGlow}>
      <LinearGradient
        colors={[`${visual.color}4D`, `${visual.color}14`, colors.background]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.iconFill}
      >
        {!showImage || resolved.origin === 'remote' ? <Ionicons name={visual.icon} size={size * 0.44} color={visual.color} /> : null}
        {showImage ? (
          <Image
            source={resolved.source}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={resolved.origin === 'remote' ? 160 : 0}
            cachePolicy="memory-disk"
            onError={() => setFailedKey(sourceKey)}
          />
        ) : null}
      </LinearGradient>
    </GlowRing>
  );
}

/** Dark pill with gold price text that overlaps the bottom edge of an item circle. */
export function PricePill({ price }: { price: number }) {
  return (
    <View style={styles.pricePill}>
      <Text numeric style={styles.pricePillText}>{price}</Text>
    </View>
  );
}

interface ItemTileProps {
  item: Item;
  onPress?: () => void;
  /**
   * `grid` = items-guide cell (circle + price pill, name + passive summary beside it),
   * `slot` = build slot circle with price pill only, `row` = list row, `chip` = tiny inline slot.
   */
  variant?: 'grid' | 'slot' | 'row' | 'chip';
  /** Small label shown on the icon, e.g. the build slot number. */
  badge?: string;
  /** Diameter of the circle for `slot` / `grid`. */
  size?: number;
  style?: StyleProp<ViewStyle>;
}

export function ItemTile({ item, onPress, variant = 'grid', badge, size, style }: ItemTileProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const name = l(item.name);
  // The Arabic name is stored as "English — Arabic"; the grid gives each its own line.
  const arabic = name === item.name.en ? null : (name.split(' — ')[1] ?? name);
  const a11y = `${name}, ${t(`itemCategory.${item.category}`)}, ${t('ui.gold', { price: item.price })}`;
  const summary = item.passive ? l(item.passive.name) : t(`itemCategory.${item.category}`);

  const circle = (diameter: number, withPrice: boolean) => (
    <View style={styles.circleWrap}>
      <ItemIcon item={item} size={diameter} />
      {withPrice ? <PricePill price={item.price} /> : null}
      {badge ? (
        <LinearGradient colors={gradients.primary} style={styles.badge}>
          <Text numeric style={styles.badgeText}>{badge}</Text>
        </LinearGradient>
      ) : null}
    </View>
  );

  const common = {
    onPress,
    disabled: !onPress,
    accessibilityRole: onPress ? ('button' as const) : undefined,
    accessibilityLabel: a11y,
  };

  if (variant === 'slot') {
    return (
      <Pressable {...common} style={({ pressed }) => [styles.slot, pressed && styles.pressed, style]}>
        {circle(size ?? 56, true)}
      </Pressable>
    );
  }

  if (variant === 'chip') {
    return (
      <Pressable {...common} style={({ pressed }) => [styles.chip, pressed && styles.pressed, style]}>
        {circle(size ?? 40, false)}
        <Text style={styles.chipName} numberOfLines={2}>
          {name}
        </Text>
      </Pressable>
    );
  }

  if (variant === 'row') {
    return (
      <Pressable {...common} style={({ pressed }) => [styles.row, pressed && styles.pressedBg, style]}>
        {circle(size ?? 46, false)}
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.summary} numberOfLines={1}>
            {summary}
          </Text>
        </View>
        <View style={styles.inlinePrice}>
          <View style={styles.coin} />
          <Text numeric style={styles.inlinePriceText}>{item.price}</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable {...common} style={({ pressed }) => [styles.grid, pressed && styles.pressedBg, style]}>
      {circle(size ?? 52, true)}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name.en}
        </Text>
        {arabic ? (
          <Text style={styles.arabic} numberOfLines={1}>
            {arabic}
          </Text>
        ) : null}
        <Text style={styles.summary} numberOfLines={1}>
          {summary}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconFill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  circleWrap: { alignItems: 'center', paddingBottom: 8 },
  pricePill: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    minWidth: 40,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(9,9,15,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.55)',
    alignItems: 'center',
  },
  pricePillText: { color: colors.goldHighlight, fontSize: 11, fontWeight: fontWeight.black, letterSpacing: 0.3 },
  badge: {
    position: 'absolute',
    top: 0,
    end: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: colors.text, fontSize: 10, fontWeight: fontWeight.bold },
  grid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
  },
  slot: { alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.sm,
  },
  body: { flex: 1, gap: 2 },
  chip: { width: 64, alignItems: 'center', gap: spacing.xs },
  chipName: { color: colors.textSecondary, fontSize: 10, textAlign: 'center' },
  pressed: { opacity: 0.8 },
  pressedBg: { backgroundColor: colors.surfaceAlt },
  arabic: { color: colors.goldHighlight, fontSize: 12, textAlign: 'left' },
  name: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  summary: { color: '#A78BFA', fontSize: fontSize.xs, lineHeight: 16, textAlign: 'left' },
  inlinePrice: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  coin: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold, borderWidth: 1.5, borderColor: colors.goldHighlight },
  inlinePriceText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
});
