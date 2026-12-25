import { DIFFICULTIES, HERO_ROLES, LANES, type Difficulty, type Hero, type HeroRole, type Lane } from '@abouelela/shared';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlashList } from '@shopify/flash-list';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  EmptyState,
  ErrorState,
  FilterChips,
  SearchBar,
  SkeletonList,
  type FilterOption,
} from '@/components/ui';
import { TierHeroCard } from '@/components/ui/TierHeroCard';
import { useHeroes, type HeroFilters } from '@/db';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { colors, fontSize, fontWeight, radius, roleColors, spacing, tactical } from '@/theme';
import { Text } from '@/components/ui/AppText';

const COLUMNS = 3;

export default function HeroesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [roles, setRoles] = useState<HeroRole[]>([]);
  const [lanes, setLanes] = useState<Lane[]>([]);
  const [difficulties, setDifficulties] = useState<Difficulty[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const extraCount = lanes.length + difficulties.length;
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
        <TierHeroCard hero={item} onPress={() => router.push({ pathname: '/hero/[id]', params: { id: item.id } })} />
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
      <View style={styles.searchRow}>
        <View style={styles.flex}>
          <SearchBar value={query} onChangeText={setQuery} placeholder={t('heroes.searchPlaceholder')} returnKeyType="done" />
        </View>
        <Pressable
          onPress={() => setMoreOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: moreOpen }}
          accessibilityLabel={`${t('heroes.lane')} / ${t('heroes.difficulty')}`}
          style={({ pressed }) => [styles.filterBtn, (moreOpen || extraCount > 0) && styles.filterBtnOn, pressed && styles.pressed]}
        >
          <Ionicons name="options-outline" size={22} color={moreOpen || extraCount > 0 ? colors.goldHighlight : colors.text} />
          {extraCount > 0 ? (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{extraCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
      <FilterChips options={roleOptions} selected={roles} onChange={setRoles} allLabel={t('heroes.all')} accessibilityLabel={t('heroes.role')} />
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
      <Modal visible={moreOpen} transparent animationType="fade" onRequestClose={() => setMoreOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMoreOpen(false)} accessibilityRole="button" accessibilityLabel={t('common.close')}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <Text style={styles.sheetTitle}>{`${t('heroes.lane')} / ${t('heroes.difficulty')}`}</Text>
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
            <View style={styles.sheetActions}>
              {extraCount > 0 ? (
                <Pressable
                  onPress={() => {
                    setLanes([]);
                    setDifficulties([]);
                  }}
                  accessibilityRole="button"
                  style={styles.sheetBtn}
                >
                  <Text style={styles.clearText}>{t('heroes.clearFilters')}</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => setMoreOpen(false)} accessibilityRole="button" style={[styles.sheetBtn, styles.sheetDone]}>
                <Text style={styles.sheetDoneText}>{t('heroes.count', { count: heroes.data?.length ?? 0 })}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filterBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnOn: { borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gold,
  },
  filterBadgeText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.bold },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    gap: spacing.md,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: tactical.steel,
    backgroundColor: tactical.gunmetal,
  },
  sheetTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  sheetBtn: { minHeight: 44, paddingHorizontal: spacing.lg, justifyContent: 'center', borderRadius: radius.md },
  sheetDone: { backgroundColor: colors.gold },
  sheetDoneText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  morePanel: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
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
  clearText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  listHeader: { marginBottom: spacing.md },
  // flex:1 shares the row; maxWidth keeps a short last row from stretching.
  cell: { flex: 1, paddingHorizontal: spacing.xs / 2 + 1, paddingBottom: spacing.sm },
});
