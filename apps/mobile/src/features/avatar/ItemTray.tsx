import type { CosmeticItem } from '@abouelela/shared';
import { Ban, Store } from 'lucide-react-native';
import { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { cosmeticName, type ItemState } from '@/domain/cosmetics/catalog';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { ITEM_CELL, ItemCell } from './ItemCell';

type Entry = CosmeticItem | 'none' | 'shop';
interface ItemTrayProps {
  items: readonly CosmeticItem[];
  stateOf: (item: CosmeticItem) => ItemState;
  pickedId: string | null;
  /** Something of this type is worn, so it can be taken off. */
  worn: CosmeticItem | null;
  /** Pieces of this type that are sold and not owned yet; 0 hides the shop card. */
  forSale: number;
  onPress: (item: CosmeticItem) => void;
  onTakeOff: (item: CosmeticItem) => void;
  onShop: () => void;
}

/** One row that scrolls sideways: take off, what the player has, what he can reach, then the way to the shop. */
export function ItemTray({ items, stateOf, pickedId, worn, forSale, onPress, onTakeOff, onShop }: ItemTrayProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const data: Entry[] = [...(worn ? (['none'] as const) : []), ...items, ...(forSale > 0 ? (['shop'] as const) : [])];
  const renderItem = useCallback(
    ({ item: entry }: { item: Entry }) => {
      if (entry === 'none')
        return (
          <Pressable onPress={() => worn && onTakeOff(worn)} accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            <Ban size={26} color={colors.textSecondary} />
            <Text style={styles.cardText}>{t('cosmetics.studio.takeOffCard')}</Text>
          </Pressable>
        );
      if (entry === 'shop')
        return (
          <Pressable onPress={onShop} accessibilityRole="button" style={({ pressed }) => [styles.card, styles.shop, pressed && styles.pressed]}>
            <Store size={26} color={colors.goldHighlight} />
            <Text style={[styles.cardText, styles.shopText]}>{t('cosmetics.studio.moreInShop', { count: forSale })}</Text>
          </Pressable>
        );
      return <ItemCell item={entry} state={stateOf(entry)} picked={entry.id === pickedId} name={cosmeticName(entry, locale)} onPress={onPress} />;
    },
    [forSale, locale, onPress, onShop, onTakeOff, pickedId, stateOf, t, worn],
  );
  return (
    <FlatList
      horizontal
      data={data}
      renderItem={renderItem}
      keyExtractor={(e) => (typeof e === 'string' ? e : e.id)}
      extraData={pickedId}
      showsHorizontalScrollIndicator={false}
      initialNumToRender={5}
      windowSize={3}
      contentContainerStyle={styles.row}
      ListEmptyComponent={<Text style={styles.empty}>{t('cosmetics.studio.nothingYet')}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm },
  card: { width: ITEM_CELL, minHeight: 148, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: 4, borderWidth: 1, borderColor: tactical.steel, backgroundColor: tactical.gunmetal },
  cardText: { color: colors.text, fontSize: fontSize.xs, lineHeight: 18, fontWeight: fontWeight.bold, textAlign: 'center' },
  shop: { borderColor: tactical.goldEdge, backgroundColor: '#221C10' },
  shopText: { color: colors.goldHighlight },
  pressed: { opacity: 0.82 },
  empty: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left', paddingVertical: spacing.lg },
});
