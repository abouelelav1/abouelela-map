import { DIFFICULTIES, HERO_ROLES, LANES, type Difficulty, type Hero, type HeroRole, type Lane } from '@abouelela/shared';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlashList } from '@shopify/flash-list';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  EmptyState,
  ErrorState,
  FilterChips,
  HeroCard,
  SearchBar,
  SkeletonList,
  type FilterOption,
} from '@/components/ui';
import { useHeroes, type HeroFilters } from '@/db';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { colors, fontSize, fontWeight, roleColors, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';

const COLUMNS = 3;

export default function HeroesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [roles, setRoles] = useState<HeroRole[]>([]);
  const [lanes, setLanes] = useState<Lane[]>([]);
  const [difficulties, setDifficulties] = useState<Difficulty[]>([]);
  const debouncedQuery = useDebouncedValue(query, 120);

  const filters: HeroFilters = useMemo(
    () => ({ query: debouncedQuery.trim() || undefined, roles, lanes, difficulties }),
    [debouncedQuery, roles, lanes, difficulties],
  );
  const heroes = useHeroes(filters);
  const hasFilters = Boolean(query.trim()) || roles.length > 0 || lanes.length > 0 || difficulties.length > 0;

  const clearAll = () => {
    setQuery('');
    setRoles([]);
    setLanes([]);
    setDifficulties([]);
  };

  const roleOptions: FilterOption<HeroRole>[] = HERO_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`), color: roleColors[r] }));
  const laneOptions: FilterOption<Lane>[] = LANES.map((l) => ({ value: l, label: t(`lanes.${l}`) }));
  const difficultyOptions: FilterOption<Difficulty>[] = DIFFICULTIES.map((d) => ({
    value: d,
    label: t(`difficulty.${d}`),
    color: colors.gold,
  }));

  const renderItem = useCallback(
    ({ item }: { item: Hero }) => (
      <View style={styles.cell}>
        <HeroCard hero={item} onPress={() => router.push({ pathname: '/hero/[id]', params: { id: item.id } })} />
      </View>
    ),
    [router],
  );

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {t('heroes.title')}
        </Text>
        {heroes.data ? (
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {t('heroes.count', { count: heroes.data.length })}
          </Text>
        ) : null}
      </View>
      <SearchBar value={query} onChangeText={setQuery} placeholder={t('heroes.searchPlaceholder')} returnKeyType="done" />
      <FilterRow label={t('heroes.role')}>
        <FilterChips options={roleOptions} selected={roles} onChange={setRoles} allLabel={t('heroes.all')} accessibilityLabel={t('heroes.role')} />
      </FilterRow>
      <FilterRow label={t('heroes.lane')}>
        <FilterChips options={laneOptions} selected={lanes} onChange={setLanes} allLabel={t('heroes.all')} accessibilityLabel={t('heroes.lane')} />
      </FilterRow>
      <FilterRow label={t('heroes.difficulty')}>
        <FilterChips
          options={difficultyOptions}
          selected={difficulties}
          onChange={setDifficulties}
          allLabel={t('heroes.all')}
          accessibilityLabel={t('heroes.difficulty')}
        />
      </FilterRow>
      {hasFilters ? (
        <Pressable onPress={clearAll} accessibilityRole="button" style={styles.clear} hitSlop={6}>
          <Text style={styles.clearText}>{t('heroes.clearFilters')}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  let empty;
  if (heroes.isPending) {
    empty = <SkeletonList count={9} variant="hero" columns={COLUMNS} accessibilityLabel={t('common.loading')} />;
  } else if (heroes.isError) {
    empty = <ErrorState onRetry={() => void heroes.refetch()} />;
  } else {
    empty = (
      <EmptyState
        icon="people-outline"
        title={t('heroes.emptyTitle')}
        message={t('heroes.emptyBody')}
        actionLabel={hasFilters ? t('heroes.clearFilters') : undefined}
        onAction={hasFilters ? clearAll : undefined}
      />
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <FlashList
        data={heroes.data ?? []}
        keyExtractor={(hero) => hero.id}
        renderItem={renderItem}
        numColumns={COLUMNS}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={styles.listHeader}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.filterRow}>
      <Text style={styles.filterLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg - 3, paddingTop: spacing.lg, paddingBottom: spacing.xxxl },
  header: { gap: spacing.md, marginBottom: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, textAlign: 'left' },
  count: { color: colors.textSecondary, fontSize: fontSize.sm },
  filterRow: { gap: spacing.xs },
  filterLabel: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    textAlign: 'left',
  },
  clear: { alignSelf: 'flex-start' },
  clearText: { color: colors.primaryHover, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  listHeader: { marginBottom: spacing.md },
  // flex:1 shares the row; maxWidth keeps a short last row from stretching.
  cell: { flex: 1, paddingHorizontal: spacing.xs / 2 + 1, paddingBottom: spacing.sm },
});
