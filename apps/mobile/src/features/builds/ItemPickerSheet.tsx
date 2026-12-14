import type { Item } from '@abouelela/shared';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CategoryTabs, EmptyState, ErrorState, ItemTile, SearchBar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { useItems } from '@/db';
import { ITEM_GUIDE_TABS, itemsForGuide, type ItemGuideTab } from '@/domain/items/guide';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

interface ItemPickerSheetProps {
  visible: boolean;
  title: string;
  /** Items already in the build; shown dimmed and not selectable. */
  disabledIds: ReadonlySet<string>;
  onSelect: (item: Item) => void;
  onClose: () => void;
}

/** Full-screen item picker for the build creator: category tabs + Arabic/English search. */
export function ItemPickerSheet({ visible, title, disabledIds, onSelect, onClose }: ItemPickerSheetProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<ItemGuideTab>('attack');
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 120);
  const items = useItems();
  const list = useMemo(() => itemsForGuide(items.data ?? [], { tab, query: debounced }), [items.data, tab, debounced]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={[styles.sheet, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.close}>
            <X size={20} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.controls}>
          <SearchBar value={query} onChangeText={setQuery} placeholder={t('items.searchPlaceholder')} />
          {!debounced.trim() ? (
            <CategoryTabs<ItemGuideTab> tabs={ITEM_GUIDE_TABS.map((value) => ({ value, label: t(`items.tabs.${value}`) }))} value={tab} onChange={setTab} />
          ) : null}
        </View>
        {items.isPending ? (
          <SkeletonList count={8} columns={4} variant="item" accessibilityLabel={t('common.loading')} />
        ) : items.isError ? (
          <ErrorState onRetry={() => void items.refetch()} />
        ) : (
          <FlashList
            data={list}
            numColumns={4}
            keyExtractor={(i) => i.id}
            extraData={disabledIds}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            ListEmptyComponent={<EmptyState icon="search-outline" title={t('items.emptyTitle')} message={t('items.emptyBody')} />}
            renderItem={({ item }) => {
              const disabled = disabledIds.has(item.id);
              return (
                <View style={[styles.cell, disabled && styles.disabled]}>
                  <ItemTile
                    item={item}
                    variant="slot"
                    size={58}
                    onPress={
                      disabled
                        ? undefined
                        : () => {
                            if (Platform.OS !== 'web') void Haptics.selectionAsync();
                            onSelect(item);
                          }
                    }
                  />
                  <Text style={styles.name} numberOfLines={2}>
                    {l(item.name)}
                  </Text>
                </View>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, gap: spacing.md },
  title: { flex: 1, color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  close: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.border },
  controls: { padding: spacing.lg, gap: spacing.md },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxxl },
  cell: { flex: 1, alignItems: 'center', padding: spacing.xs, gap: 2 },
  disabled: { opacity: 0.3 },
  name: { color: colors.text, fontSize: fontSize.xs, textAlign: 'center', minHeight: 28 },
});
