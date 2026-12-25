import type { Hero, HeroRatings } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Share2 } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { gameAsset, skillAsset } from '@/assets';
import { QuickViewSheet, type QuickViewTarget } from '@/components/QuickViewSheet';
import { EmptyState, ErrorState, HeroArtwork, HeroAvatar, RatingRing, SkeletonBlock, SkeletonCard } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { useTabInSight } from '@/components/ui/useTabInSight';
import { useCountersFor, useHero, useHeroBuilds, useHeroSkills } from '@/db';
import { patchMetaBadge, displayTier } from '@/domain/heroes/radar';
import { useMyProfile, useToggleFavoriteHero } from '@/features/account/hooks';
import { HeroVideosTab } from '@/features/community/GuideCard';
import { BuildsTab } from '@/features/hero/BuildsTab';
import { CountersTab } from '@/features/hero/CountersTab';
import { HeroGuideCard } from '@/features/hero/HeroGuideCard';
import { LoreTab, OfficialMatchups, OfficialStatsCard, PanelTitle, PatchChangeCard, SkinsStrip, SkinsTab } from '@/features/hero/OfficialPanels';
import { useHeroSkins, useOfficialHero } from '@/features/hero/officialHooks';
import { heroGuideScore } from '@/features/hero/score';
import { SkillsTab } from '@/features/hero/SkillsTab';
import { MasteryTab } from '@/features/mastery/MasteryTab';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { shareLink } from '@/domain/share/links';
import { useMissionPing } from '@/hooks/useMissionPing';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { getCachedRemoteMedia } from '@/services/hybridMedia';
import { skinImageUrl } from '@/services/official/officialService';
import { colors, fontSize, radius, roleColors, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

const TABS = [
  { key: 'overview', ar: 'نظرة عامة', en: 'Overview' },
  { key: 'mastery', ar: 'خطة الاحتراف', en: 'Mastery' },
  { key: 'lore', ar: 'القصة', en: 'Lore' },
  { key: 'skills', ar: 'المهارات', en: 'Skills' },
  { key: 'skins', ar: 'الاسكنز', en: 'Skins' },
  { key: 'builds', ar: 'البيلد', en: 'Builds' },
  { key: 'counters', ar: 'المضادات', en: 'Counters' },
  { key: 'videos', ar: 'شروحات', en: 'Videos' },
] as const;
type Tab = (typeof TABS)[number]['key'];
const isTab = (v: unknown): v is Tab => typeof v === 'string' && TABS.some((t) => t.key === v);

const RATING_KEYS: { key: keyof HeroRatings; ar: string; en: string; color: string }[] = [
  { key: 'durability', ar: 'التحمل', en: 'Durability', color: '#38BDF8' },
  { key: 'offense', ar: 'الضرر', en: 'Damage', color: '#F97316' },
  { key: 'control', ar: 'التحكم', en: 'Control', color: '#A855F7' },
  { key: 'mobility', ar: 'الحركة', en: 'Mobility', color: '#10B981' },
];
const ROLE_EN: Record<string, string> = { tank: 'TANK', fighter: 'FIGHTER', assassin: 'ASSASSIN', mage: 'MAGE', marksman: 'MARKSMAN', support: 'SUPPORT' };
const BANNER_H = 330;
/** Height of the solid top bar's button row; the tabs dock right under it. */
const BAR_H = 50;
const STUCK_AT = BANNER_H - BAR_H;
/** The big name is about to slide under the bar: the bar turns solid and carries the name itself. */
const NAMED_AT = STUCK_AT - 75;

export default function HeroDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; section?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const hero = useHero(id);
  const [tab, setTab] = useState<Tab>(isTab(params.section) ? params.section : 'overview');
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  // Once the art has scrolled away, the top bar turns solid and carries the hero's name and the tabs.
  const [stuck, setStuck] = useState(false);
  const [named, setNamed] = useState(false);
  useMissionPing('open_hero', hero.data?.id);
  const [quickView, setQuickView] = useState<QuickViewTarget | null>(null);

  useEffect(() => {
    setTab(isTab(params.section) ? params.section : 'overview');
    setStuck(false);
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [id, params.section]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/heroes'));
  const openHero = (heroId: string) => router.push({ pathname: '/hero/[id]', params: { id: heroId } });
  const openPlan = (heroId: string) => router.push({ pathname: '/hero/[id]', params: { id: heroId, section: 'mastery' } });
  const changeTab = (next: Tab) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setTab(next);
    if (stuck) scroller.current?.scrollTo({ y: STUCK_AT, animated: false });
  };

  if (hero.isPending) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={styles.padded}>
          <SkeletonBlock height={BANNER_H - 40} rounded={radius.xl} />
          <SkeletonCard variant="detail" />
        </View>
      </SafeAreaView>
    );
  }
  if (hero.isError || !hero.data) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={[styles.padded, styles.centered]}>
          {hero.isError ? (
            <ErrorState onRetry={() => void hero.refetch()} />
          ) : (
            <EmptyState icon="help-circle-outline" title={t('heroDetail.notFoundTitle')} message={t('heroDetail.notFoundBody')} actionLabel={t('heroDetail.back')} onAction={goBack} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const h = hero.data;
  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroller}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          setStuck(e.nativeEvent.contentOffset.y >= STUCK_AT);
          setNamed(e.nativeEvent.contentOffset.y >= NAMED_AT);
        }}
      >
        <HeroBanner hero={h} topInset={insets.top} isAr={isAr} />
        <TabBar tab={tab} onChange={changeTab} isAr={isAr} />
        <Animated.View key={tab} entering={FadeInDown.duration(240)} style={styles.body}>
          {tab === 'overview' ? (
            <View style={styles.stack}>
              <OverviewPanel hero={h} isAr={isAr} onTab={changeTab} onOpenHero={openHero} />
              <HeroGuideCard hero={h} />
            </View>
          ) : null}
          {tab === 'mastery' ? <MasteryTab hero={h} onOpenHero={openPlan} /> : null}
          {tab === 'lore' ? <LoreTab hero={h} isAr={isAr} onOpenHero={openHero} /> : null}
          {tab === 'skills' ? <SkillsTab hero={h} /> : null}
          {tab === 'skins' ? <SkinsTab hero={h} isAr={isAr} /> : null}
          {tab === 'builds' ? <BuildsTab hero={h} onQuickView={setQuickView} onOpenHero={openHero} /> : null}
          {tab === 'videos' ? <HeroVideosTab hero={h} /> : null}
          {tab === 'counters' ? (
            <View style={styles.stack}>
              <OfficialMatchups hero={h} isAr={isAr} onOpenHero={openHero} />
              <CountersTab hero={h} onOpenHero={openHero} onQuickView={setQuickView} />
            </View>
          ) : null}
        </Animated.View>
      </ScrollView>
      <TopBar hero={h} topInset={insets.top} isAr={isAr} onBack={goBack} stuck={named}>
        {stuck ? <TabBar tab={tab} onChange={changeTab} isAr={isAr} /> : null}
      </TopBar>
      <QuickViewSheet target={quickView} onClose={() => setQuickView(null)} />
    </View>
  );
}

/** Back · title · share + bookmark. Over the art it is clear; `stuck` makes it solid, with the tabs as children. */
function TopBar({ hero, topInset, isAr, onBack, stuck, children }: { hero: Hero; topInset: number; isAr: boolean; onBack: () => void; stuck: boolean; children?: ReactNode }) {
  const l = useLocalized();
  const { userId } = useAuthSession();
  const profile = useMyProfile();
  const toggle = useToggleFavoriteHero();
  const favs = profile.data?.favoriteHeroIds ?? [];
  const saved = favs.includes(hero.id);
  const Back = isRTL() ? ArrowRight : ArrowLeft;
  const share = () =>
    void Share.share({
      message: isAr
        ? `${l(hero.name)} — ${l(hero.title)} على MOBA PRO 🎮\n${shareLink('hero', hero.id)}`
        : `${l(hero.name)} — ${l(hero.title)} on MOBA PRO 🎮\n${shareLink('hero', hero.id)}`,
    });
  return (
    <View style={[styles.topWrap, stuck && styles.topSolid]} pointerEvents="box-none">
      <View style={[styles.topBar, { paddingTop: topInset + 6, height: topInset + BAR_H }]} pointerEvents="box-none">
      <IconBtn onPress={onBack} label={isAr ? 'رجوع' : 'Back'}>
        <Back size={18} color={colors.text} />
      </IconBtn>
      <View style={[styles.topTitle, !isAr && styles.topTitleOne]} pointerEvents="none">
        {stuck ? <Text style={styles.topTitleAr}>{l(hero.name)}</Text> : null}
        {stuck && isAr ? <Text style={styles.topTitleEn}>{hero.name.en.toUpperCase()}</Text> : null}
      </View>
      <View style={styles.topActions}>
        <IconBtn onPress={share} label={isAr ? 'مشاركة' : 'Share'}>
          <Share2 size={17} color={colors.text} />
        </IconBtn>
        {userId ? (
          <IconBtn onPress={() => toggle.mutate({ heroId: hero.id, current: favs })} label={isAr ? 'حفظ في المفضلة' : 'Bookmark'}>
            {saved ? <BookmarkCheck size={17} color={colors.goldHighlight} /> : <Bookmark size={17} color={colors.text} />}
          </IconBtn>
        ) : null}
      </View>
      </View>
      {children}
    </View>
  );
}

function IconBtn({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

/** Full-bleed art (HD banner → default skin → bundled art) with the bilingual name block. */
function HeroBanner({ hero, topInset, isAr }: { hero: Hero; topInset: number; isAr: boolean }) {
  const { width } = useWindowDimensions();
  const skins = useHeroSkins(hero.id);
  const height = BANNER_H + topInset;
  const banner = getCachedRemoteMedia(`hero_banner:${hero.id}`)?.cdnUrl ?? skinImageUrl(skins.data?.find((s) => s.tier === 'Default')?.hdPath) ?? null;
  const tier = displayTier(hero);
  const meta = patchMetaBadge(hero);
  const accent = roleColors[hero.roles[0] ?? 'fighter'];
  return (
    <View style={{ height }}>
      {banner ? (
        <Image source={{ uri: banner }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={200} />
      ) : (
        <HeroArtwork hero={hero} width={width} height={height} shape="banner" monogram={false} />
      )}
      <LinearGradient colors={['rgba(9,9,15,0.7)', 'rgba(9,9,15,0)']} style={styles.topShade} pointerEvents="none" />
      <LinearGradient colors={['rgba(9,9,15,0)', 'rgba(9,9,15,0.75)', '#09090F']} locations={[0.35, 0.75, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Animated.View entering={FadeInUp.duration(380)} style={styles.bannerText}>
        <Text style={[styles.heroName, { textShadowColor: `${accent}AA` }]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">
          {hero.name.en.toUpperCase()}
          <Text style={styles.heroNameAr}>{`  —  ${hero.name.ar}`}</Text>
        </Text>
        <Text style={styles.heroSub} numberOfLines={1}>
          {isAr ? `${hero.title.ar} • ${hero.title.en}` : hero.title.en}
        </Text>
        <View style={styles.badges}>
          {tier ? (
            <View style={styles.tierBadge}>
              <Text numeric style={styles.tierBadgeText}>{`TIER ${tier}`}</Text>
            </View>
          ) : null}
          <View style={styles.roleBadge}>
            <Text numeric style={styles.roleBadgeText}>
              {hero.roles.map((r) => ROLE_EN[r] ?? r).join(' / ')}
            </Text>
          </View>
          {meta ? (
            <View style={styles.metaBadge}>
              <Text numeric style={styles.metaBadgeText}>{meta}</Text>
            </View>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

/** Bilingual tabs with a gold underline. */
function TabBar({ tab, onChange, isAr }: { tab: Tab; onChange: (t: Tab) => void; isAr: boolean }) {
  const { strip, place } = useTabInSight<Tab>(tab);
  return (
    <View style={styles.tabsWrap}>
      <ScrollView {...strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <Pressable key={t.key} onLayout={place(t.key)} onPress={() => onChange(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
              <Text style={[styles.tabAr, on && styles.tabOn]}>{isAr ? t.ar : t.en}</Text>
              <Text numeric style={[styles.tabEn, on && styles.tabOn]}>
                {isAr ? t.en : t.ar}
              </Text>
              <View style={[styles.tabLine, on && styles.tabLineOn]} />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function OverviewPanel({ hero, isAr, onTab, onOpenHero }: { hero: Hero; isAr: boolean; onTab: (t: Tab) => void; onOpenHero: (id: string) => void }) {
  const official = useOfficialHero(hero.id);
  const lore = official.data?.lore;
  return (
    <View style={styles.stack}>
      <SkinsStrip hero={hero} isAr={isAr} onAll={() => onTab('skins')} />
      <View style={styles.row2}>
        <CombatStats hero={hero} isAr={isAr} />
        <SkillsMini hero={hero} isAr={isAr} onOpen={() => onTab('skills')} />
      </View>
      <PatchChangeCard hero={hero} isAr={isAr} />
      <OfficialStatsCard hero={hero} isAr={isAr} />
      {lore ? (
        <Pressable onPress={() => onTab('lore')} style={styles.panel} accessibilityRole="button">
          <PanelTitle ar="قصة البطل" en="Hero lore" isAr={isAr} />
          <Text style={styles.loreTeaser} numberOfLines={2}>
            {lore}
          </Text>
        </Pressable>
      ) : null}
      <View style={styles.row2}>
        <MetaBuildMini hero={hero} isAr={isAr} onOpen={() => onTab('builds')} />
        <CountersMini hero={hero} isAr={isAr} onOpen={() => onTab('counters')} onOpenHero={onOpenHero} />
      </View>
    </View>
  );
}

function CombatStats({ hero, isAr }: { hero: Hero; isAr: boolean }) {
  return (
    <View style={[styles.panel, styles.half]}>
      <Text style={styles.miniTitle}>{isAr ? 'إحصائيات القتال' : 'Combat stats'}</Text>
      <View style={styles.combatRow}>
        <RatingRing score={heroGuideScore(hero)} label={isAr ? 'التقييم' : 'Rating'} size={70} />
        <View style={styles.bars}>
          {RATING_KEYS.filter((r) => hero.ratings[r.key] !== null).map((k) => {
            const v = hero.ratings[k.key];
            return (
              <View key={k.key} style={styles.barRow}>
                <Text style={styles.barLabel} numberOfLines={1}>
                  {isAr ? k.ar : k.en}
                </Text>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${v ?? 0}%`, backgroundColor: k.color }]} />
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/** Shown in place of a skill picture that is not in the app yet (a hero released after the asset pack). */
const SLOT_LETTER: Record<string, string> = { passive: 'P', s1: '1', s2: '2', s3: '3', ultimate: 'U' };

function SkillsMini({ hero, isAr, onOpen }: { hero: Hero; isAr: boolean; onOpen: () => void }) {
  const skills = useHeroSkills(hero.id);
  return (
    <Pressable onPress={onOpen} style={[styles.panel, styles.half]} accessibilityRole="button">
      <Text style={styles.miniTitle}>{isAr ? 'المهارات' : 'Skills'}</Text>
      <View style={styles.iconGrid}>
        {(skills.data ?? []).slice(0, 5).map((s) => {
          const icon = skillAsset(s.heroId, s.slot);
          return icon ? <Image key={s.id} source={icon} style={styles.skillIcon} contentFit="cover" /> : (
            <View key={s.id} style={[styles.skillIcon, styles.skillEmpty, styles.skillLetterBox]}>
              <Text numeric style={styles.skillLetter}>{SLOT_LETTER[s.slot]}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.link}>{isAr ? 'التفاصيل ›' : 'Details ›'}</Text>
    </Pressable>
  );
}

function MetaBuildMini({ hero, isAr, onOpen }: { hero: Hero; isAr: boolean; onOpen: () => void }) {
  const builds = useHeroBuilds(hero.id);
  const b = builds.data?.[0];
  return (
    <Pressable onPress={onOpen} style={[styles.panel, styles.half]} accessibilityRole="button">
      <Text style={styles.miniTitle}>{isAr ? 'بيلد الميتا ›' : 'Meta build ›'}</Text>
      <View style={styles.iconRow}>
        {(b?.itemIds ?? []).slice(0, 6).map((itemId, i) => {
          const icon = gameAsset('items', itemId);
          return icon ? <Image key={`${itemId}${i}`} source={icon} style={styles.itemIcon} contentFit="cover" /> : <View key={`${itemId}${i}`} style={[styles.itemIcon, styles.skillEmpty]} />;
        })}
        {!b ? <Text style={styles.muted}>{isAr ? 'مفيش بيلد لسه' : 'No build yet'}</Text> : null}
      </View>
    </Pressable>
  );
}

function CountersMini({ hero, isAr, onOpen, onOpenHero }: { hero: Hero; isAr: boolean; onOpen: () => void; onOpenHero: (id: string) => void }) {
  const counters = useCountersFor(hero.id);
  return (
    <Pressable onPress={onOpen} style={[styles.panel, styles.half]} accessibilityRole="button">
      <Text style={styles.miniTitle}>{isAr ? 'المضادات ›' : 'Counters ›'}</Text>
      <View style={styles.iconRow}>
        {(counters.data ?? []).slice(0, 5).map((c) => (
          <Pressable key={c.hero.id} onPress={() => onOpenHero(c.hero.id)} accessibilityRole="button">
            <HeroAvatar hero={c.hero} size={30} glow={false} />
          </Pressable>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  padded: { padding: spacing.lg, paddingTop: 64, gap: spacing.lg },
  centered: { flex: 1, justifyContent: 'center' },
  scroll: { paddingBottom: spacing.xxxl * 2 },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  stack: { gap: spacing.md },
  topWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  topSolid: { backgroundColor: colors.background },
  topBar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: spacing.md },
  topTitle: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  topTitleOne: { bottom: 12 },
  topTitleAr: { color: colors.text, fontSize: fontSize.md, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 22 },
  topTitleEn: { color: colors.textSecondary, fontSize: 10, fontFamily: fontFamilyFor('rajdhani', '700'), letterSpacing: 1 },
  topActions: { flexDirection: 'row', gap: spacing.sm },
  iconBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,18,34,0.75)', borderWidth: 1, borderColor: colors.glowBorder },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 130 },
  bannerText: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.md, gap: 4 },
  heroName: {
    color: colors.text,
    fontSize: 30,
    fontFamily: fontFamilyFor('rajdhani', '700'),
    letterSpacing: 1,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  heroNameAr: { fontFamily: fontFamilyFor('cairo', '800'), fontSize: 24 },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tierBadge: { paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: tactical.goldBright, backgroundColor: 'rgba(245,158,11,0.15)', borderRadius: 4 },
  tierBadgeText: { color: tactical.goldBright, fontSize: 12, fontFamily: fontFamilyFor('rajdhani', '700') },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: colors.border, backgroundColor: 'rgba(20,18,34,0.8)', borderRadius: 4 },
  roleBadgeText: { color: colors.text, fontSize: 12, fontFamily: fontFamilyFor('rajdhani', '700') },
  metaBadge: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 4, backgroundColor: tactical.goldBright },
  metaBadgeText: { color: '#1A1205', fontSize: 12, fontFamily: fontFamilyFor('rajdhani', '700') },
  tabsWrap: { backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border },
  tabs: { paddingHorizontal: spacing.md, gap: spacing.md },
  tab: { alignItems: 'center', paddingTop: spacing.sm },
  tabAr: { color: colors.textSecondary, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '700'), lineHeight: 20 },
  tabEn: { color: colors.textMuted, fontSize: 10 },
  tabOn: { color: tactical.goldBright },
  tabLine: { marginTop: 6, height: 2, width: '100%', backgroundColor: 'transparent' },
  tabLineOn: { backgroundColor: tactical.goldBright },
  row2: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  panel: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  miniTitle: { color: colors.text, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '800'), textAlign: 'left' },
  combatRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bars: { flex: 1, gap: 5 },
  barRow: { gap: 2 },
  barLabel: { color: colors.textSecondary, fontSize: 9, textAlign: 'left' },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.chip, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  skillIcon: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, borderColor: tactical.goldEdge },
  skillLetterBox: { alignItems: 'center', justifyContent: 'center' },
  skillLetter: { color: colors.goldHighlight, fontSize: 13 },
  skillEmpty: { backgroundColor: colors.chip },
  iconRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' },
  itemIcon: { width: 28, height: 28, borderRadius: 14 },
  link: { color: colors.goldHighlight, fontSize: 11, textAlign: 'left' },
  loreTeaser: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  muted: { color: colors.textMuted, fontSize: 11 },
});
