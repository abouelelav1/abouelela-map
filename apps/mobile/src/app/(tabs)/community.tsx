import { formatCount, normalizeSearchText, type CommunityPost, type Hero, type LiveStream, type YouTubeGuide } from '@abouelela/shared';
import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { competeArt } from '@/assets/uiArt';
import { EmptyState, ErrorState, HeroAvatar, SectionHeader, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { HudIconButton } from '@/components/ui/HudIconButton';
import { SearchBar } from '@/components/ui/SearchBar';
import { useHeroes } from '@/db';
import { COMMUNITY_TABS, guidesPerHero, isCommunityTab, type CommunityTab } from '@/domain/community/rules';
import { GuideCard } from '@/features/community/GuideCard';
import { useCommunityFeed, useLiveStreams, useYoutubeGuides } from '@/features/community/hooks';
import { LiveChallengeCard } from '@/features/community/LiveChallengeCard';
import { LiveRow, LiveStrip } from '@/features/community/LiveStrip';
import { Pills } from '@/features/community/parts';
import { PatchNews } from '@/features/community/PatchNews';
import { PatchView } from '@/features/patch/PatchView';
import { PostCard } from '@/features/community/PostCard';
import { useViewTracking } from '@/features/community/useViewTracking';
import { useUnreadNotificationCount } from '@/features/home/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, gradients, spacing, tactical } from '@/theme';

type Item =
  | { type: 'live' }
  | { type: 'patch' }
  | { type: 'patchAll' }
  | { type: 'post'; post: CommunityPost }
  | { type: 'videosHead' }
  | { type: 'video'; guide: YouTubeGuide }
  | { type: 'challenge' }
  | { type: 'stream'; stream: LiveStream }
  | { type: 'heroRow'; heroes: Hero[] }
  | { type: 'heroFilter' }
  | { type: 'heroSearch' }
  | { type: 'state'; key: string; state: 'loading' | 'error' | 'empty' };

const HEROES_PER_ROW = 4;
const VIEWABILITY = { itemVisiblePercentThreshold: 60, minimumViewTime: 800 };
const keyOf = (item: Item) =>
  item.type === 'post' ? item.post.id : item.type === 'video' ? item.guide.id : item.type === 'stream' ? item.stream.id : item.type === 'heroRow' ? `h-${item.heroes[0]!.id}` : item.type === 'state' ? `s-${item.key}` : item.type;

export default function CommunityScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<CommunityTab>(isCommunityTab(params.tab) ? params.tab : 'all');
  const [lastParam, setLastParam] = useState(params.tab);
  if (params.tab !== lastParam) {
    setLastParam(params.tab);
    if (isCommunityTab(params.tab)) setTab(params.tab);
  }
  const [heroFilter, setHeroFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [pulling, setPulling] = useState(false);
  const { userId } = useAuthSession();
  const feed = useCommunityFeed();
  const streams = useLiveStreams();
  const guides = useYoutubeGuides();
  const heroes = useHeroes();
  const see = useViewTracking();

  const heroById = useMemo(() => new Map((heroes.data ?? []).map((h) => [h.id, h])), [heroes.data]);
  const perHero = useMemo(() => guidesPerHero(guides.items), [guides.items]);

  const items = useMemo<Item[]>(() => {
    const status = (q: { isLoading: boolean; isError: boolean }, count: number, key: string): Item[] =>
      count > 0 ? [] : [{ type: 'state', key, state: q.isLoading ? 'loading' : q.isError ? 'error' : 'empty' }];
    const posts = feed.items.map((post): Item => ({ type: 'post', post }));
    switch (tab) {
      case 'patch':
        return [{ type: 'patchAll' }];
      case 'posts':
        return [...status(feed.query, posts.length, 'posts'), ...posts];
      case 'videos': {
        const list = guides.items.filter((g) => heroFilter === 'all' || g.heroId === heroFilter);
        return [...(perHero.size > 1 ? [{ type: 'heroFilter' } as const] : []), ...status(guides.query, list.length, 'videos'), ...list.map((guide): Item => ({ type: 'video', guide }))];
      }
      case 'live':
        return [{ type: 'challenge' }, ...status(streams.query, streams.items.length, 'live'), ...streams.items.map((stream): Item => ({ type: 'stream', stream }))];
      case 'heroes': {
        const q = normalizeSearchText(search);
        const list = (heroes.data ?? []).filter((h) => !q || normalizeSearchText(`${h.name.ar} ${h.name.en}`).includes(q));
        // Heroes with videos come first; the rest keep the usual order.
        list.sort((a, b) => (perHero.get(b.id) ?? 0) - (perHero.get(a.id) ?? 0));
        const rows: Item[] = [];
        for (let i = 0; i < list.length; i += HEROES_PER_ROW) rows.push({ type: 'heroRow', heroes: list.slice(i, i + HEROES_PER_ROW) });
        return [{ type: 'heroSearch' }, ...status(heroes, rows.length, 'heroes'), ...rows];
      }
      default:
        return [
          { type: 'live' },
          { type: 'patch' },
          ...(posts.length ? posts.slice(0, 1) : status(feed.query, 0, 'posts')),
          ...(guides.items.length ? [{ type: 'videosHead' } as const, ...guides.items.slice(0, 2).map((guide): Item => ({ type: 'video', guide }))] : []),
          ...posts.slice(1),
        ];
    }
  }, [tab, feed.items, feed.query, guides.items, guides.query, streams.items, streams.query, heroes, perHero, heroFilter, search]);

  const reload = () => Promise.all([feed.query.refetch(), streams.query.refetch(), guides.query.refetch()]);
  const refresh = () => {
    setPulling(true);
    void reload().finally(() => setPulling(false));
  };
  const create = () => router.push(userId ? '/community/new' : '/auth/login');

  const renderState = (item: Extract<Item, { type: 'state' }>) => {
    if (item.state === 'loading') return <SkeletonList count={3} accessibilityLabel={t('common.loading')} />;
    if (item.state === 'error') return <ErrorState onRetry={() => void (item.key === 'heroes' ? heroes.refetch() : reload())} />;
    switch (item.key) {
      case 'posts':
        return <EmptyState icon="images-outline" title={isAr ? 'لسه مفيش منشورات' : 'No posts yet'} message={isAr ? 'اكتب أول منشور، وهينزل هنا بعد المراجعة.' : 'Write the first one. It appears here after review.'} actionLabel={isAr ? 'اكتب منشور' : 'Write a post'} onAction={create} />;
      case 'videos':
        return <EmptyState icon="logo-youtube" title={isAr ? 'لسه مفيش شروحات' : 'No videos yet'} message={isAr ? 'بنختار شروحات كويسة لكل بطل. لحد ما تنزل، افتح صفحة البطل ودوّر على شرحه.' : 'We are picking good videos for each hero. Until then, open a hero and search for a guide.'} actionLabel={isAr ? 'اختار بطل' : 'Choose a hero'} onAction={() => setTab('heroes')} />;
      case 'live':
        return <EmptyState icon="radio-outline" title={isAr ? 'مفيش حد لايف دلوقتي' : 'Nobody is live right now'} message={isAr ? 'أول ما حد من صناع المحتوى يفتح لايف هتلاقيه هنا.' : 'Creators appear here as soon as they go live.'} />;
      default:
        return <EmptyState icon="search-outline" title={isAr ? 'مفيش بطل بالاسم ده' : 'No hero with this name'} />;
    }
  };

  const render = ({ item }: { item: Item }) => {
    if (item.type === 'live') return <View style={styles.block}><LiveStrip streams={streams} onAll={() => setTab('live')} /></View>;
    if (item.type === 'heroFilter') {
      const options = [{ key: 'all', label: isAr ? 'كل الأبطال' : 'All heroes' }, ...[...perHero.keys()].flatMap((id) => (heroById.has(id) ? [{ key: id, label: heroById.get(id)!.name[locale] }] : []))];
      return <View style={styles.block}><Pills items={options} value={heroFilter} onChange={setHeroFilter} label={isAr ? 'اختار البطل' : 'Choose a hero'} /></View>;
    }
    return (
      <View style={[styles.block, styles.pad]}>
        {item.type === 'patch' ? <PatchNews heroById={heroById} />
          : item.type === 'patchAll' ? <PatchView />
          : item.type === 'post' ? <PostCard post={item.post} />
          : item.type === 'video' ? <GuideCard guide={item.guide} hero={item.guide.heroId ? heroById.get(item.guide.heroId) : undefined} patch={guides.patch} />
          : item.type === 'challenge' ? <LiveChallengeCard />
          : item.type === 'stream' ? <LiveRow stream={item.stream} sample={streams.sample} />
          : item.type === 'videosHead' ? <SectionHeader accent="#FF0000" title={isAr ? 'شروحات الأبطال • يوتيوب' : 'Hero guides • YouTube'} actionLabel={isAr ? 'عرض الكل' : 'See all'} onAction={() => setTab('videos')} />
          : item.type === 'heroSearch' ? <SearchBar value={search} onChangeText={setSearch} placeholder={isAr ? 'دوّر على بطل' : 'Search heroes'} />
          : item.type === 'heroRow' ? <HeroRow heroes={item.heroes} perHero={perHero} isAr={isAr} />
          : renderState(item)}
      </View>
    );
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <Header isAr={isAr} />
        <View style={styles.tabs}>
          <Pills items={COMMUNITY_TABS.map((x) => ({ key: x.key, label: x[locale] }))} value={tab} onChange={setTab} label={isAr ? 'أقسام المجتمع' : 'Community sections'} />
        </View>
        <FlashList
          key={tab}
          data={items}
          renderItem={render}
          keyExtractor={keyOf}
          getItemType={(item) => item.type}
          extraData={[locale, search, heroFilter, streams, heroById, guides.patch]}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          viewabilityConfig={VIEWABILITY}
          onViewableItemsChanged={({ viewableItems }) => see(viewableItems.flatMap((v) => (v.item.type === 'post' ? [v.item.post] : [])))}
          onEndReachedThreshold={0.6}
          onEndReached={() => {
            if ((tab === 'all' || tab === 'posts') && feed.query.hasNextPage && !feed.query.isFetchingNextPage) void feed.query.fetchNextPage();
          }}
          ListFooterComponent={feed.query.isFetchingNextPage ? <ActivityIndicator color={colors.goldHighlight} style={styles.footer} /> : null}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={colors.goldHighlight} colors={[colors.gold]} progressBackgroundColor={colors.surface} />}
        />
        {(tab === 'all' || tab === 'posts') && items.some((i) => i.type === 'post') ? (
          <Pressable onPress={create} accessibilityRole="button" accessibilityLabel={isAr ? 'اكتب منشور جديد' : 'Write a new post'} style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
            <LinearGradient colors={gradients.forgedGold} style={StyleSheet.absoluteFill} />
            <View>
              <Plus size={20} color={tactical.gunmetalDeep} strokeWidth={3} />
            </View>
            <Text style={styles.fabText}>{isAr ? 'منشور' : 'Post'}</Text>
          </Pressable>
        ) : null}
      </SafeAreaView>
    </GradientBackground>
  );
}

function Header({ isAr }: { isAr: boolean }) {
  const { t } = useTranslation();
  const Back = isRTL() ? ArrowRight : ArrowLeft;
  const unread = useUnreadNotificationCount();
  return (
    <View style={styles.header}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel={t('heroDetail.back')} style={styles.back}>
        <Back size={20} color={colors.text} />
      </Pressable>
      <Text style={styles.title} accessibilityRole="header">
        {isAr ? 'المجتمع' : 'Community'}
      </Text>
      <HudIconButton icon={competeArt.iconNotifications} label={t('home.notifications')} dot={(unread.data ?? 0) > 0} onPress={() => router.push('/notifications')} />
      <HudIconButton icon={competeArt.iconSearch} label={t('common.search')} onPress={() => router.push('/search')} />
    </View>
  );
}

function HeroRow({ heroes, perHero, isAr }: { heroes: Hero[]; perHero: Map<string, number>; isAr: boolean }) {
  const l = useLocalized();
  return (
    <View style={styles.heroRow}>
      {heroes.map((h) => {
        const n = perHero.get(h.id) ?? 0;
        return (
          <Pressable
            key={h.id}
            onPress={() => router.push({ pathname: '/hero/[id]', params: { id: h.id, section: n ? 'videos' : 'overview' } })}
            accessibilityRole="link"
            accessibilityLabel={isAr ? `دليل ${h.name.ar}` : `${h.name.en} guide`}
            style={({ pressed }) => [styles.heroCell, pressed && styles.pressed]}
          >
            <HeroAvatar hero={h} size={62} glow={false} />
            <Text style={styles.heroName} numberOfLines={1}>
              {l(h.name)}
            </Text>
            <Text style={[styles.heroMeta, n > 0 && styles.heroMetaOn]} numberOfLines={1}>
              {n > 0 ? (isAr ? `${formatCount(n)} فيديو` : `${formatCount(n)} video${n > 1 ? 's' : ''}`) : isAr ? 'دليل مكتوب' : 'Written guide'}
            </Text>
          </Pressable>
        );
      })}
      {Array.from({ length: HEROES_PER_ROW - heroes.length }, (_, i) => <View key={i} style={styles.heroCell} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.border },
  title: { flex: 1, color: colors.gold, fontSize: 28, lineHeight: 42, fontWeight: fontWeight.black, textAlign: 'left' },
  tabs: { paddingVertical: spacing.md },
  list: { paddingBottom: 90 },
  block: { marginBottom: spacing.lg },
  pad: { paddingHorizontal: spacing.lg },
  footer: { paddingVertical: spacing.lg },
  fab: { position: 'absolute', bottom: spacing.md, end: spacing.lg, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, borderRadius: 24, overflow: 'hidden', borderWidth: 1.5, borderColor: tactical.goldBright, elevation: 8 },
  fabText: { color: tactical.gunmetalDeep, fontSize: fontSize.md, fontWeight: fontWeight.black },
  pressed: { opacity: 0.8 },
  heroRow: { flexDirection: 'row', gap: spacing.sm },
  heroCell: { flex: 1, alignItems: 'center', gap: 2 },
  heroName: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'center' },
  heroMeta: { color: colors.textSecondary, fontSize: 12, textAlign: 'center' },
  heroMetaOn: { color: colors.goldHighlight },
});
