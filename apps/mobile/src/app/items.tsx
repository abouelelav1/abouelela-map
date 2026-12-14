import type { Item } from '@abouelela/shared';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { CategoryTabs, EmptyState, ErrorState, FilterChips, ItemTile, SearchBar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { useItems } from '@/db';
import { ITEM_GUIDE_TABS, itemsForGuide, type ItemGuideTab, type ItemSort } from '@/domain/items/guide';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

const SORTS: ItemSort[] = ['tier', 'price_asc', 'price_desc'];

/** Items & Equipment guide (ref 04): gradient category tabs + 2-column glowing item grid. */
export default function ItemsGuideScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ItemGuideTab>('attack');
  const [tiers, setTiers] = useState<string[]>([]);
  const [sort, setSort] = useState<ItemSort>('tier');
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 120);
  const items = useItems();

  const list = useMemo(
    () => itemsForGuide(items.data ?? [], { tab, sort, tiers: tiers.map(Number), query: debounced }),
    [items.data, tab, sort, tiers, debounced],
  );

  const open = (item: Item) => router.push({ pathname: '/items/[id]', params: { id: item.id } });

  const header = (
    <View style={styles.header}>
      <BackHeader title={t('items.title')} subtitle={t('items.subtitle')} />
      <SearchBar value={query} onChangeText={setQuery} placeholder={t('items.searchPlaceholder')} />
      {debounced.trim() ? null : (
        <CategoryTabs<ItemGuideTab> tabs={ITEM_GUIDE_TABS.map((value) => ({ value, label: t(`items.tabs.${value}`) }))} value={tab} onChange={setTab} />
      )}
      <FilterChips
        options={[1, 2, 3].map((n) => ({ value: String(n), label: t('items.tier', { tier: n }), color: n === 3 ? colors.gold : colors.primary }))}
        selected={tiers}
        onChange={setTiers}
      />
      <FilterChips
        options={SORTS.map((value) => ({ value, label: t(`items.sort.${value}`) }))}
        selected={[sort]}
        multiple={false}
        onChange={(next) => setSort((next[0] as ItemSort | undefined) ?? 'tier')}
      />
      {items.data ? (
        <Text numeric style={styles.count}>
          {t('items.count', { count: list.length })}
        </Text>
      ) : null}
    </View>
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        {items.isPending ? (
          <View style={styles.pad}>
            {header}
            <SkeletonList count={6} columns={2} variant="item" accessibilityLabel={t('common.loading')} />
          </View>
        ) : items.isError ? (
          <View style={styles.pad}>
            {header}
            <ErrorState onRetry={() => void items.refetch()} />
          </View>
        ) : (
          <FlashList
            data={list}
            numColumns={2}
            keyExtractor={(i) => i.id}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={header}
            ListHeaderComponentStyle={styles.listHeader}
            contentContainerStyle={styles.list}
            ListEmptyComponent={<EmptyState icon="cube-outline" title={t('items.emptyTitle')} message={t('items.emptyBody')} />}
            renderItem={({ item }) => (
              <View style={styles.cell}>
                <ItemTile item={item} variant="grid" onPress={() => open(item)} />
              </View>
            )}
          />
        )}
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: spacing.lg, gap: spacing.lg },
  header: { gap: spacing.md },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxxl },
  listHeader: { paddingHorizontal: spacing.xs, paddingTop: spacing.lg, paddingBottom: spacing.md },
  cell: { flex: 1, padding: spacing.xs },
  count: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, textAlign: 'left' },
});
