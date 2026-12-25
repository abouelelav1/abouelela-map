import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QuickViewSheet, type QuickViewTarget } from '@/components/QuickViewSheet';
import {
  EmptyState,
  ErrorState,
  HeroAvatar,
  HeroCard,
  ItemTile,
  SearchBar,
  SectionHeader,
  SkeletonList,
} from '@/components/ui';
import { useGameSearch, type SearchResults } from '@/db';
import { communityTotal, EMPTY_COMMUNITY } from '@/domain/search/community';
import { CommunityResultsSection } from '@/features/search/CommunityResultsSection';
import { useCommunitySearch } from '@/features/search/hooks';
import { useLocale } from '@/hooks/useLocale';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useLocalized } from '@/hooks/useLocalized';
import { forwardChevron } from '@/lib/rtl';
import { useSearchStore } from '@/stores/searchStore';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { analytics } from '@/services/analytics';
import { Text } from '@/components/ui/AppText';

const SUGGESTIONS = ['Saber', 'Layla', 'ليلى', 'Blade of Despair', 'Flicker', 'Tank'];

export default function GlobalSearchScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [quickView, setQuickView] = useState<QuickViewTarget | null>(null);
  const debounced = useDebouncedValue(query, 180);
  const search = useGameSearch(debounced);
  const community = useCommunitySearch(debounced);
  const { locale } = useLocale();
  const online = community.data ?? EMPTY_COMMUNITY;
  const onlineCount = communityTotal(online);
  const { recent, addRecent, removeRecent, clearRecent } = useSearchStore();

  const remember = () => {
    addRecent(query);
    analytics.track({ name: 'search_used', scope: 'game', results: (search.data?.total ?? 0) + onlineCount });
  };

  const openHero = (id: string, section?: 'counters') => {
    remember();
    Keyboard.dismiss();
    router.push({ pathname: '/hero/[id]', params: section ? { id, section } : { id } });
  };

  const openCommunity = (href: Href) => {
    remember();
    Keyboard.dismiss();
    router.push(href);
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const trimmed = debounced.trim();
  let body: ReactNode;
  if (query.trim().length === 0) {
    body = (
      <StartPanel
        recent={recent}
        onPick={(q) => setQuery(q)}
        onRemove={removeRecent}
        onClear={clearRecent}
      />
    );
  } else if (search.isError) {
    body = <ErrorState onRetry={() => void search.refetch()} />;
  } else if (!search.data || search.data.query === '' || (search.isFetching && search.data.total === 0)) {
    body = <SkeletonList count={4} accessibilityLabel={t('common.loading')} />;
  } else if (search.data.total === 0 && onlineCount === 0) {
    body = community.isFetching ? (
      <SkeletonList count={3} accessibilityLabel={t('common.loading')} />
    ) : (
      <EmptyState icon="search-outline" title={t('search.noResultsTitle')} message={t('search.noResultsBody', { query: trimmed })} />
    );
  } else if (search.data.total === 0) {
    body = <CommunityResultsSection results={online} locale={locale} onOpen={openCommunity} />;
  } else {
    body = (
      <>
      {onlineCount > 0 ? <CommunityResultsSection results={online} locale={locale} onOpen={openCommunity} /> : null}
      <Results
        results={search.data}
        onHero={(id) => openHero(id)}
        onCounter={(id) => openHero(id, 'counters')}
        onQuickView={(target) => {
          remember();
          Keyboard.dismiss();
          setQuickView(target);
        }}
      />
      </>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={t('search.placeholder')}
            autoFocus
            onSubmitEditing={remember}
          />
        </View>
        <Pressable onPress={close} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.cancel}>{t('common.cancel')}</Text>
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>
      <QuickViewSheet target={quickView} onClose={() => setQuickView(null)} />
    </SafeAreaView>
  );
}

function StartPanel({
  recent,
  onPick,
  onRemove,
  onClear,
}: {
  recent: string[];
  onPick: (q: string) => void;
  onRemove: (q: string) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      {recent.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('search.recent')} actionLabel={t('search.clearRecent')} onAction={onClear} />
          {recent.map((q) => (
            <View key={q} style={styles.recentRow}>
              <Pressable style={styles.recentMain} onPress={() => onPick(q)} accessibilityRole="button">
                <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
                <Text style={styles.recentText} numberOfLines={1}>
                  {q}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onRemove(q)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('search.removeRecent', { query: q })}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : (
        <EmptyState icon="planet-outline" title={t('search.startTitle')} message={t('search.startBody')} />
      )}
      <SectionHeader title={t('search.suggestions')} accent={colors.primary} />
      <View style={styles.suggestions}>
        {SUGGESTIONS.map((s) => (
          <Pressable key={s} onPress={() => onPick(s)} style={styles.suggestion} accessibilityRole="button">
            <Text style={styles.suggestionText}>{s}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Results({
  results,
  onHero,
  onCounter,
  onQuickView,
}: {
  results: SearchResults;
  onHero: (id: string) => void;
  onCounter: (id: string) => void;
  onQuickView: (target: QuickViewTarget) => void;
}) {
  const { t } = useTranslation();
  const l = useLocalized();

  return (
    <View style={styles.section}>
      <Text style={styles.count} accessibilityLiveRegion="polite">
        {t('search.resultsCount', { count: results.total })}
      </Text>

      {results.heroes.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('search.heroes')} accent={colors.primary} />
          {results.heroes.map(({ hero }) => (
            <HeroCard key={hero.id} hero={hero} variant="row" onPress={() => onHero(hero.id)} />
          ))}
        </View>
      ) : null}

      {results.counters.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('search.counters')} accent={colors.danger} />
          {results.counters.map(({ hero, counterCount }) => (
            <Pressable
              key={hero.id}
              onPress={() => onCounter(hero.id)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.counterRow, pressed && styles.pressed]}
            >
              <HeroAvatar hero={hero} size={40} />
              <View style={styles.flex}>
                <Text style={styles.counterTitle}>{t('search.whoCounters', { hero: l(hero.name) })}</Text>
                <Text style={styles.counterMeta}>{t('search.counterCount', { count: counterCount })}</Text>
              </View>
              <Ionicons name={forwardChevron()} size={18} color={colors.textSecondary} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {results.items.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('search.items')} accent={colors.gold} />
          {results.items.map(({ item }) => (
            <ItemTile key={item.id} item={item} variant="row" onPress={() => onQuickView({ type: 'item', item })} />
          ))}
        </View>
      ) : null}

      {results.emblems.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('search.emblems')} accent={colors.primaryHover} />
          {results.emblems.map(({ emblem }) => (
            <SimpleRow
              key={emblem.id}
              icon="ribbon"
              color={colors.primaryHover}
              title={l(emblem.name)}
              subtitle={l(emblem.description)}
              onPress={() => onQuickView({ type: 'emblem', emblem })}
            />
          ))}
        </View>
      ) : null}

      {results.spells.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('search.spells')} accent={colors.goldHighlight} />
          {results.spells.map(({ spell }) => (
            <SimpleRow
              key={spell.id}
              icon="flash"
              color={colors.goldHighlight}
              title={l(spell.name)}
              subtitle={l(spell.description)}
              onPress={() => onQuickView({ type: 'spell', spell })}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SimpleRow({
  icon,
  color,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.counterRow, pressed && styles.pressed]}>
      <View style={[styles.simpleIcon, { backgroundColor: `${color}1F` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.counterTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.counterMeta} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  flex: { flex: 1 },
  cancel: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl * 2 },
  section: { gap: spacing.lg },
  group: { gap: spacing.sm },
  count: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'left' },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  recentMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  recentText: { color: colors.text, fontSize: fontSize.md, flex: 1, textAlign: 'left' },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  suggestion: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 2,
  },
  suggestionText: { color: colors.text, fontSize: fontSize.sm },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  pressed: { backgroundColor: colors.surfaceAlt },
  counterTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  counterMeta: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  simpleIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
