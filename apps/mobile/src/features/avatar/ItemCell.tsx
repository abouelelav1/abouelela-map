import type { CosmeticItem } from '@abouelela/shared';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { RARITY_COLORS, type ItemState } from '@/domain/cosmetics/catalog';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { GearBox } from './GearBox';

export const ITEM_CELL = 100;

export const ItemCell = memo(function ItemCell({ item, state, picked, name, onPress }: { item: CosmeticItem; state: ItemState; picked: boolean; name: string; onPress: (i: CosmeticItem) => void }) {
  const { t } = useTranslation();
  const [text, tone] =
    state.kind === 'equipped'
      ? [t('cosmetics.studio.stateEquipped'), colors.success]
      : state.kind === 'owned'
        ? [t('cosmetics.studio.stateOwned'), '#C4B5FD']
        : state.kind === 'ready'
          ? [t('cosmetics.studio.stateReady'), colors.goldHighlight]
          : state.kind === 'locked'
            ? [`${state.have.toLocaleString('en-US')} / ${state.need.toLocaleString('en-US')}`, colors.textSecondary]
            : state.kind === 'coins'
              ? [t('cosmetics.studio.buy', { price: state.price.toLocaleString('en-US') }), colors.goldHighlight]
              : [t('cosmetics.studio.toShop'), colors.textSecondary];
  const away = state.kind === 'locked' || state.kind === 'coins' || state.kind === 'shop';
  return (
    <Pressable
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      accessibilityLabel={`${name}, ${t(`cosmetics.rarity.${item.rarity}`)}, ${text}`}
      style={({ pressed }) => [styles.cell, picked && styles.cellPicked, state.kind === 'ready' && styles.cellReady, pressed && styles.pressed]}
    >
      <GearBox item={item} size={60} dim={away} still />
      <Text style={styles.cellName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[styles.cellRarity, { color: RARITY_COLORS[item.rarity].text }]} numberOfLines={1}>
        {t(`cosmetics.rarity.${item.rarity}`)}
      </Text>
      <View style={[styles.state, { borderColor: `${tone}88`, backgroundColor: `${tone}1A` }]}>
        <Text style={[styles.stateText, { color: tone }]} numberOfLines={1}>
          {text}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pressed: { opacity: 0.82 },
  cell: { width: ITEM_CELL, minHeight: 148, alignItems: 'center', justifyContent: 'space-between', gap: 2, padding: spacing.sm, borderRadius: 4, borderWidth: 1, borderColor: tactical.steel, backgroundColor: tactical.gunmetal },
  cellPicked: { borderColor: colors.goldHighlight, backgroundColor: '#221C10' },
  cellReady: { borderColor: tactical.goldEdge },
  cellName: { color: colors.text, fontSize: fontSize.xs, lineHeight: 18, fontWeight: fontWeight.bold, textAlign: 'center' },
  cellRarity: { fontSize: 11, lineHeight: 16, fontWeight: fontWeight.bold, textAlign: 'center' },
  state: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 3, paddingHorizontal: 4, alignItems: 'center' },
  stateText: { fontSize: 11, lineHeight: 18, fontWeight: fontWeight.bold, textAlign: 'center' },
});
