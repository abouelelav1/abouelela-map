import { HERO_ROLES, type Hero, type HeroRole } from '@abouelela/shared';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useMemo, useState, type ReactElement } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { EmptyState, ErrorState, FilterChips, HeroCard, SearchBar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { useHeroes } from '@/db';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { colors, fontSize, fontWeight, roleColors, spacing } from '@/theme';

interface HeroGridProps {
  onSelect: (hero: Hero) => void;
  /** Heroes that cannot be picked (already used elsewhere); shown dimmed. */
  disabledIds?: ReadonlySet<string>;
  selectedId?: string | null;
  searchPlaceholder?: string;
  header?: ReactElement | null;
  columns?: number;
}

/** Searchable, role-filterable hero grid (offline). Base of every hero picker. */
export function HeroGrid({ onSelect, disabledIds, selectedId, searchPlaceholder, header, columns = 3 }: HeroGridProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [roles, setRoles] = useState<HeroRole[]>([]);
  const debounced = useDebouncedValue(query, 120);
  const filters = useMemo(() => ({ query: debounced.trim() || undefined, roles }), [debounced, roles]);
  const heroes = useHeroes(filters);

  const controls = (
    <View style={styles.controls}>
      {header}
      <SearchBar value={query} onChangeText={setQuery} placeholder={searchPlaceholder ?? t('heroes.searchPlaceholder')} />
      <FilterChips
        options={HERO_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`), color: roleColors[r] }))}
        selected={roles}
        onChange={setRoles}
        allLabel={t('counters.allHeroes')}
      />
    </View>
  );

  if (heroes.isPending) {
    return (
      <View style={styles.pad}>
        {controls}
        <SkeletonList count={6} columns={columns} variant="hero" accessibilityLabel={t('common.loading')} />
      </View>
    );
  }
  if (heroes.isError) {
    return (
      <View style={styles.pad}>
        {controls}
        <ErrorState onRetry={() => void heroes.refetch()} />
      </View>
    );
  }

  return (
    <FlashList
      data={heroes.data}
      numColumns={columns}
      keyExtractor={(h) => h.id}
      extraData={{ disabledIds, selectedId }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={controls}
      ListHeaderComponentStyle={styles.listHeader}
      contentContainerStyle={styles.list}
      ListEmptyComponent={<EmptyState icon="search-outline" title={t('heroes.emptyTitle')} message={t('heroes.emptyBody')} />}
      renderItem={({ item }) => {
        const disabled = disabledIds?.has(item.id) ?? false;
        return (
          <View style={[styles.cell, disabled && styles.disabled]}>
            <HeroCard
              hero={item}
              selected={selectedId === item.id}
              onPress={
                disabled
                  ? undefined
                  : () => {
                      if (Platform.OS !== 'web') void Haptics.selectionAsync();
                      onSelect(item);
                    }
              }
            />
          </View>
        );
      }}
    />
  );
}

interface HeroPickerSheetProps extends Omit<HeroGridProps, 'header'> {
  visible: boolean;
  title: string;
  onClose: () => void;
}

/** Full-height modal hero picker. */
export function HeroPickerSheet({ visible, title, onClose, onSelect, ...grid }: HeroPickerSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={[styles.sheet, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle} accessibilityRole="header">
            {title}
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.close}>
            <X size={20} color={colors.text} />
          </Pressable>
        </View>
        <HeroGrid
          {...grid}
          onSelect={(hero) => {
            onSelect(hero);
            onClose();
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.lg, gap: spacing.lg },
  controls: { gap: spacing.md },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxxl },
  listHeader: { paddingHorizontal: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.md },
  cell: { flex: 1, padding: spacing.xs },
  disabled: { opacity: 0.3 },
  sheet: { flex: 1, backgroundColor: colors.background },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, gap: spacing.md },
  sheetTitle: { flex: 1, color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  close: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
