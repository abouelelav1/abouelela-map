import { normalizeSearchText, type Build } from '@abouelela/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { Plus, QrCode } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { CategoryTabs, EmptyState, ErrorState, SearchBar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { useAllBuilds, useHeroes, useItems } from '@/db';
import { BuildRow } from '@/features/builds/BuildRow';
import { ImportCodeSheet } from '@/features/builds/ImportCodeSheet';
import { useMyBuilds } from '@/features/builds/hooks';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { analytics } from '@/services/analytics';
import { useImportedBuildStore } from '@/stores/importedBuildStore';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

type Tab = 'editorial' | 'mine';

interface Row {
  build: Build;
  sync?: { syncedAt: string | null; isPublic: boolean };
}

/** Builds browser: editorial builds (offline) and the player's own builds (device + account). */
export default function BuildsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = params.tab === 'mine' ? 'mine' : 'editorial';
  const [query, setQuery] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const debounced = useDebouncedValue(query, 150);
  const setImported = useImportedBuildStore((s) => s.set);

  const editorial = useAllBuilds();
  const mine = useMyBuilds();
  const heroes = useHeroes();
  const items = useItems();
  const heroById = useMemo(() => new Map((heroes.data ?? []).map((h) => [h.id, h])), [heroes.data]);
  const itemsById = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data]);

  const source = tab === 'mine' ? mine : editorial;
  const rows = useMemo<Row[]>(() => {
    const all: Row[] =
      tab === 'mine'
        ? (mine.data ?? []).map((s) => ({ build: s.build, sync: { syncedAt: s.syncedAt, isPublic: s.isPublic } }))
        : (editorial.data ?? []).map((build) => ({ build }));
    const q = normalizeSearchText(debounced);
    if (!q) return all;
    return all.filter(({ build }) => {
      const hero = heroById.get(build.heroId);
      const haystack = [hero?.name.en, hero?.name.ar, build.title.en, build.title.ar, build.heroId].filter(Boolean).join(' ');
      return normalizeSearchText(haystack).includes(q);
    });
  }, [tab, mine.data, editorial.data, debounced, heroById]);

  const pending = source.isPending || heroes.isPending || items.isPending;
  const failed = source.isError || heroes.isError || items.isError;

  const header = (
    <View style={styles.header}>
      <BackHeader title={t('builds.title')} subtitle={t('builds.subtitle')} />
      <View style={styles.actions}>
        <Action icon={<Plus size={16} color={colors.text} />} label={t('builds.newBuild')} primary onPress={() => router.push('/builds/create')} />
        <Action icon={<QrCode size={16} color={colors.goldHighlight} />} label={t('builds.importCode')} onPress={() => setImportOpen(true)} />
      </View>
      <CategoryTabs<Tab>
        tabs={[
          { value: 'editorial', label: t('builds.tabs.editorial') },
          { value: 'mine', label: t('builds.tabs.mine') },
        ]}
        value={tab}
        onChange={(next) => router.setParams({ tab: next })}
      />
      <SearchBar value={query} onChangeText={setQuery} placeholder={t('builds.searchPlaceholder')} />
    </View>
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        {pending ? (
          <View style={styles.pad}>
            {header}
            <SkeletonList count={4} variant="row" accessibilityLabel={t('common.loading')} />
          </View>
        ) : failed ? (
          <View style={styles.pad}>
            {header}
            <ErrorState onRetry={() => [source, heroes, items].forEach((q) => void q.refetch())} />
          </View>
        ) : (
          <FlashList
            data={rows}
            keyExtractor={(r) => r.build.id}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={header}
            ListHeaderComponentStyle={styles.listHeader}
            contentContainerStyle={styles.list}
            ItemSeparatorComponent={() => <View style={styles.sep} />}
            ListEmptyComponent={
              tab === 'mine' && !debounced ? (
                <EmptyState icon="hammer-outline" title={t('builds.emptyMineTitle')} message={t('builds.emptyMineBody')} />
              ) : (
                <EmptyState icon="search-outline" title={t('builds.emptyTitle')} message={t('builds.emptyBody')} />
              )
            }
            renderItem={({ item }) => (
              <BuildRow
                build={item.build}
                hero={heroById.get(item.build.heroId)}
                itemsById={itemsById}
                sync={item.sync}
                onPress={() => router.push({ pathname: '/builds/[id]', params: { id: item.build.id } })}
              />
            )}
          />
        )}
      </SafeAreaView>
      <ImportCodeSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(build) => {
          setImportOpen(false);
          setImported(build);
          analytics.track({ name: 'build_imported', heroId: build.heroId });
          router.push({ pathname: '/builds/create', params: { source: 'import' } });
        }}
      />
    </GradientBackground>
  );
}

function Action({ icon, label, onPress, primary }: { icon: React.ReactNode; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.action, primary && styles.actionPrimary, pressed && styles.pressed]}>
      {icon}
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: spacing.lg, gap: spacing.lg },
  header: { gap: spacing.md },
  listHeader: { paddingBottom: spacing.lg },
  list: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  sep: { height: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
    backgroundColor: colors.chip,
  },
  actionPrimary: { borderColor: 'rgba(124,58,237,0.7)', backgroundColor: 'rgba(124,58,237,0.25)' },
  actionText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
});
