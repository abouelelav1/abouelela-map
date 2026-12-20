import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient as SvgGradient, Polygon, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { competeArt, rankBadgeArt } from '@/assets/uiArt';
import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/AppText';
import { ChamferButton, chamferPoints, TacticalFrame } from '@/components/ui/TacticalFrame';
import { useCurrentGameVersion, useHeroes } from '@/db';
import { RANK_LABELS, rankBadgeKey } from '@/domain/progression/profileExtras';
import { levelFromXp } from '@/domain/progression/rules';
import { pickFeaturedTournament } from '@/domain/tournaments/rules';
import { useTournamentList, useUnreadNotificationCount } from '@/features/home/hooks';
import { useMyPlayerCard, useMyProfileDetails } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { colors, fontSize, radius, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

const XP_PER_LEVEL = 500;

/** Small round tactical button (search / notifications) with an optional red dot. */
function HudIconButton({ icon, label, dot, onPress }: { icon: number; label: string; dot?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}>
      <Image source={icon} style={styles.hudBtnIcon} contentFit="contain" />
      {dot ? <View style={styles.redDot} /> : null}
    </Pressable>
  );
}

/** Player's own rank (from the profile) — real data only; prompts to set it when missing. */
function RankBadge({ isAr }: { isAr: boolean }) {
  const { userId } = useAuthSession();
  const details = useMyProfileDetails();
  const { card } = useMyPlayerCard();
  const rank = details.data?.inGameRank ?? null;
  const key = rankBadgeKey(rank);
  const name = card.data?.displayName;
  const label = !userId
    ? isAr
      ? 'سجّل وحدد رانكك'
      : 'Sign in to set rank'
    : rank
      ? `${RANK_LABELS[rank].toUpperCase()}${name ? ` • ${name}` : ''}`
      : isAr
        ? 'حدد رانكك'
        : 'Set your rank';
  return (
    <Pressable
      onPress={() => router.push((userId ? '/account/profile-details' : '/auth/login') as Href)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.rankBadge, pressed && styles.pressed]}
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} viewBox="0 0 180 44" preserveAspectRatio="none">
        <Defs>
          <SvgGradient id="rankFill" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={tactical.gunmetalLight} />
            <Stop offset="100%" stopColor={tactical.gunmetalDeep} />
          </SvgGradient>
        </Defs>
        <Polygon points={chamferPoints(180, 44, 10, 0.75)} fill="url(#rankFill)" stroke={tactical.goldEdge} strokeWidth={1.5} />
      </Svg>
      {key ? <Image source={rankBadgeArt[key]} style={styles.rankImg} contentFit="contain" /> : null}
      <Text style={styles.rankText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Slim tactical ticker: the real featured tournament, or a plain arena label. */
function Ticker({ isAr }: { isAr: boolean }) {
  const list = useTournamentList();
  const featured = useMemo(() => (list.data ? pickFeaturedTournament(list.data, Date.now()) : null), [list.data]);
  const live = featured?.status === 'in_progress';
  const text = featured
    ? `${isAr ? featured.title.ar : featured.title.en} • ${
        live ? (isAr ? 'شغالة دلوقتي' : 'Running now') : isAr ? 'التسجيل مفتوح' : 'Registration open'
      }`
    : isAr
      ? 'ساحة MOBA PRO • البطولات مجانية والجوايز من الرعاة'
      : 'MOBA PRO Arena • Free tournaments, sponsor prizes';
  const stripes = (
    <Svg width={28} height={22} viewBox="0 0 28 22">
      {[0, 7, 14, 21].map((x) => (
        <Line key={x} x1={x} y1={22} x2={x + 10} y2={0} stroke={tactical.hazard} strokeWidth={3} />
      ))}
    </Svg>
  );
  return (
    <Pressable
      onPress={() => router.push((featured ? `/tournaments/${featured.id}` : '/tournaments') as Href)}
      accessibilityRole="link"
      accessibilityLabel={text}
      style={styles.ticker}
    >
      {stripes}
      {live ? (
        <View style={styles.liveTag}>
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      ) : (
        <View style={styles.tickerDot} />
      )}
      <Text style={styles.tickerText} numberOfLines={1}>
        {text}
      </Text>
      {stripes}
    </Pressable>
  );
}

/** One glowing draft slot (empty: no fake picks). */
function DraftSlot({ side }: { side: 'blue' | 'red' }) {
  const color = side === 'blue' ? tactical.blueTeam : tactical.redTeam;
  const glowBg = side === 'blue' ? tactical.blueTeamGlow : tactical.redTeamGlow;
  return (
    <View style={styles.slotCol}>
      <View style={[styles.slot, { borderColor: color, backgroundColor: glowBg, shadowColor: color }]} />
      <View style={[styles.banDot, { borderColor: color }]} />
    </View>
  );
}

/** Clean SVG bracket (8 → 4 → 2 → final) around a trophy. */
function BracketTree() {
  const W = 300;
  const H = 150;
  const leftX = [8, 44, 80];
  const rightX = [W - 8, W - 44, W - 80];
  const rows8 = [15, 45, 105, 135];
  const rows4 = [30, 120];
  const mid = 75;
  const seg = (x1: number, y1: number, x2: number, y2: number, k: string, gold = false) => (
    <Line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={gold ? tactical.goldEdge : tactical.steelLight} strokeWidth={gold ? 2 : 1.5} />
  );
  const side = (xs: number[], dir: 1 | -1, p: string) => [
    ...rows8.map((y, i) => seg(xs[0]!, y, xs[1]!, y, `${p}a${i}`)),
    ...rows4.map((y, i) => seg(xs[1]!, y - 15, xs[1]!, y + 15, `${p}b${i}`)),
    ...rows4.map((y, i) => seg(xs[1]!, y, xs[2]!, y, `${p}c${i}`)),
    seg(xs[2]!, rows4[0]!, xs[2]!, rows4[1]!, `${p}d`),
    seg(xs[2]!, mid, xs[2]! + dir * 50, mid, `${p}e`, true),
  ];
  return (
    <View style={styles.bracketWrap}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        {side(leftX, 1, 'l')}
        {side(rightX, -1, 'r')}
      </Svg>
      <Image source={competeArt.trophyArena} style={styles.bracketTrophy} contentFit="contain" />
    </View>
  );
}

/** 2×2 HUD pod. */
function HudPod({ icon, title, subtitle, onPress, children }: { icon: number; title: string; subtitle: string; onPress: () => void; children?: ReactNode }) {
  return (
    <TacticalFrame cut={12} hazard={false} onPress={onPress} accessibilityLabel={title} style={styles.pod} contentStyle={styles.podContent}>
      <Image source={icon} style={styles.podIcon} contentFit="contain" />
      <Text style={styles.podTitle} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.podSub} numberOfLines={2}>
        {subtitle}
      </Text>
      {children}
    </TacticalFrame>
  );
}

function CompactBar({ icon, title, subtitle, onPress }: { icon: number; title: string; subtitle: string; onPress: () => void }) {
  return (
    <TacticalFrame cut={10} hazard={false} ornaments={false} onPress={onPress} accessibilityLabel={title} style={styles.compact} contentStyle={styles.compactContent}>
      <Image source={icon} style={styles.compactIcon} contentFit="contain" />
      <View style={styles.flex}>
        <Text style={styles.compactTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.compactSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </TacticalFrame>
  );
}

export default function CompeteScreen() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const reduceMotion = useReducedMotion();
  const heroes = useHeroes({});
  const heroCount = heroes.data?.length ?? 133;
  const version = useCurrentGameVersion();
  const unread = useUnreadNotificationCount();
  const { card } = useMyPlayerCard();
  const xp = card.data?.xp ?? null;
  const xpRatio = xp === null ? null : (xp % XP_PER_LEVEL) / XP_PER_LEVEL;

  const openTournaments = () => router.push('/tournaments' as Href);

  // Slow VS pulse on the draft stage (off with Reduce Motion).
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [pulse, reduceMotion]);
  const vsStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.06 }] }));

  const enter = (delay: number) => (reduceMotion ? undefined : FadeInDown.delay(delay).duration(280));

  return (
    <Screen>
      {/* 1. Header */}
      <Animated.View entering={enter(0)} style={styles.header}>
        <View style={styles.headerRow}>
          <RankBadge isAr={isAr} />
          <View style={styles.headerActions}>
            <HudIconButton icon={competeArt.iconSearch} label={isAr ? 'بحث' : 'Search'} onPress={() => router.push('/search' as Href)} />
            <HudIconButton
              icon={competeArt.iconNotifications}
              label={isAr ? 'الإشعارات' : 'Notifications'}
              dot={(unread.data ?? 0) > 0}
              onPress={() => router.push('/notifications' as Href)}
            />
          </View>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {t('compete.title')}
        </Text>
        <Text style={styles.subtitle}>{t('compete.subtitle')}</Text>
        <Ticker isAr={isAr} />
      </Animated.View>

      {/* 3. Smart 5v5 draft stage */}
      <Animated.View entering={enter(60)}>
        <TacticalFrame contentStyle={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Image source={competeArt.draftSwords} style={styles.cardIcon} contentFit="contain" />
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>{isAr ? 'مساعد الدرافت الذكي 5v5' : 'Smart 5v5 Draft Assistant'}</Text>
              <View style={styles.pillRow}>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>
                    {heroCount} {isAr ? 'بطل متاح' : 'heroes'}
                  </Text>
                </View>
                {version.data?.id ? (
                  <View style={[styles.pill, styles.pillGold]}>
                    <Text style={[styles.pillText, styles.pillGoldText]}>PATCH {version.data.id}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.stage}>
            <Image source={competeArt.draftStageBg} style={StyleSheet.absoluteFill} contentFit="cover" />
            <LinearGradient colors={[colors.transparent, tactical.gunmetalDeep]} style={StyleSheet.absoluteFill} />
            <View style={styles.stageRow}>
              <View style={styles.team}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <DraftSlot key={`b${i}`} side="blue" />
                ))}
              </View>
              <Animated.View style={[styles.vsWrap, vsStyle]}>
                <Image source={competeArt.vsEmblem} style={styles.vs} contentFit="contain" accessibilityLabel="VS" />
              </Animated.View>
              <View style={styles.team}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <DraftSlot key={`r${i}`} side="red" />
                ))}
              </View>
            </View>
          </View>

          <Text style={styles.cardDesc}>{t('compete.draftDesc')}</Text>
          <ChamferButton label={isAr ? 'ابدأ الدرافت الآن ➔' : 'Start the draft ➔'} onPress={() => router.push('/draft')} accessibilityLabel={t('compete.draft')} />
        </TacticalFrame>
      </Animated.View>

      {/* 4. Tournaments arena & bracket hub */}
      <Animated.View entering={enter(120)}>
        <TacticalFrame contentStyle={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Image source={competeArt.trophyArena} style={styles.cardIcon} contentFit="contain" />
            <Text style={[styles.cardTitle, styles.flex]}>{isAr ? 'ساحة البطولات الكبرى • جدول المواجهات' : 'Tournament Arena • Brackets'}</Text>
          </View>
          <View style={styles.pillRow}>
            {['BO3 / BO5', '5v5 TEAMS & 1v1 SOLO', 'SINGLE ELIMINATION'].map((p) => (
              <View key={p} style={styles.metalPill}>
                <Text style={styles.metalPillText}>{p}</Text>
              </View>
            ))}
          </View>
          <BracketTree />
          <ChamferButton label={isAr ? 'دخول ساحة البطولات' : 'Enter the arena'} onPress={openTournaments} chevrons={false} />
        </TacticalFrame>
      </Animated.View>

      {/* 5. HUD pods */}
      <Animated.View entering={enter(170)} style={styles.grid}>
        <HudPod icon={competeArt.iconTeams} title={isAr ? 'إدارة الفرق 5v5' : '5v5 Teams'} subtitle={isAr ? 'كوّن فريقك وادعي صحابك' : 'Build your squad'} onPress={() => router.push('/teams' as Href)} />
        <HudPod icon={competeArt.iconLfg} title={isAr ? 'البحث عن لاعبين LFG' : 'Find players (LFG)'} subtitle={isAr ? 'لاقي تيم أو لاعب ناقص' : 'Find a team or player'} onPress={() => router.push('/lfg' as Href)} />
        <HudPod icon={competeArt.iconCounters} title={t('compete.counters')} subtitle={t('compete.countersDesc')} onPress={() => router.push('/counters')} />
        <HudPod icon={competeArt.iconXp} title={isAr ? 'مهام الـ XP والموسم' : 'XP & season missions'} subtitle={isAr ? 'كمّل مهامك واكسب XP' : 'Complete missions, earn XP'} onPress={() => router.push('/missions' as Href)}>
          {xpRatio !== null && xp !== null ? (
            <View style={styles.xpWrap} accessibilityLabel={isAr ? `المستوى ${levelFromXp(xp)}` : `Level ${levelFromXp(xp)}`}>
              <View style={styles.xpTrack}>
                <LinearGradient colors={[colors.primary, colors.goldHighlight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.xpFill, { width: `${Math.max(4, xpRatio * 100)}%` }]} />
              </View>
              <Text style={styles.xpText}>Lv {levelFromXp(xp)}</Text>
            </View>
          ) : null}
        </HudPod>
      </Animated.View>

      {/* 6. Compact bars */}
      <Animated.View entering={enter(220)} style={styles.compactRow}>
        <CompactBar icon={competeArt.iconCompare} title={t('compete.compare')} subtitle={isAr ? 'بطلين جنب بعض' : 'Side by side'} onPress={() => router.push('/compare')} />
        <CompactBar icon={competeArt.iconSupport} title={isAr ? 'مركز الدعم والتذاكر' : 'Support & tickets'} subtitle={isAr ? 'كلّم الفريق' : 'Talk to the team'} onPress={() => router.push('/support' as Href)} />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  header: { gap: spacing.sm, marginBottom: spacing.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  hudBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: tactical.steel,
    backgroundColor: tactical.gunmetal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudBtnIcon: { width: 28, height: 28 },
  redDot: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: tactical.live,
    borderWidth: 1.5,
    borderColor: tactical.gunmetal,
  },
  rankBadge: { height: 44, minWidth: 150, maxWidth: 220, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm },
  rankImg: { width: 34, height: 34 },
  rankText: { color: tactical.goldBright, fontSize: fontSize.xs, fontFamily: fontFamilyFor('rajdhani', '700'), flexShrink: 1, letterSpacing: 0.5 },
  title: { color: colors.text, fontSize: 30, fontFamily: fontFamilyFor('cairo', '900'), lineHeight: 44, textShadowColor: tactical.goldEdge, textShadowRadius: 10 },
  subtitle: { color: tactical.goldBright, fontSize: fontSize.sm, marginTop: -spacing.xs },
  ticker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 34,
    paddingHorizontal: spacing.xs,
    borderWidth: 1,
    borderColor: tactical.steel,
    backgroundColor: tactical.gunmetalDeep,
    overflow: 'hidden',
  },
  liveTag: { backgroundColor: tactical.live, paddingHorizontal: 6, borderRadius: 3 },
  liveText: { color: colors.text, fontSize: 10, fontFamily: fontFamilyFor('rajdhani', '700') },
  tickerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  tickerText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.xs },
  cardContent: { padding: spacing.lg, gap: spacing.md },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cardIcon: { width: 52, height: 52 },
  cardTitle: { color: colors.text, fontSize: fontSize.lg, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 28 },
  cardDesc: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xxs },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: tactical.steel, backgroundColor: tactical.gunmetalDeep },
  pillText: { color: colors.text, fontSize: fontSize.xs, fontFamily: fontFamilyFor('rajdhani', '700') },
  pillGold: { borderColor: tactical.goldEdge },
  pillGoldText: { color: tactical.goldBright },
  metalPill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderWidth: 1, borderColor: tactical.steelLight, backgroundColor: tactical.gunmetalLight },
  metalPillText: { color: colors.textSecondary, fontSize: 10, fontFamily: fontFamilyFor('rajdhani', '700'), letterSpacing: 0.6 },
  stage: { height: 170, borderWidth: 1, borderColor: tactical.steel, overflow: 'hidden', justifyContent: 'center' },
  stageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm },
  team: { gap: spacing.xs },
  slotCol: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  slot: { width: 26, height: 22, borderWidth: 1.5, borderRadius: 4, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  banDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
  vsWrap: { alignItems: 'center', justifyContent: 'center' },
  vs: { width: 92, height: 92 },
  bracketWrap: { height: 150, justifyContent: 'center', alignItems: 'center' },
  bracketTrophy: { position: 'absolute', top: 30, left: 0, right: 0, height: 90 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.lg },
  pod: { width: '47.5%', flexGrow: 1 },
  podContent: { padding: spacing.md, gap: spacing.xs, minHeight: 150 },
  podIcon: { width: 48, height: 48 },
  podTitle: { color: colors.text, fontSize: fontSize.md, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 22 },
  podSub: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18 },
  xpWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  xpTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: tactical.gunmetalDeep, borderWidth: 1, borderColor: tactical.steel, overflow: 'hidden' },
  xpFill: { height: '100%', borderRadius: 3 },
  xpText: { color: tactical.goldBright, fontSize: 10, fontFamily: fontFamilyFor('rajdhani', '700') },
  compactRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.lg },
  compact: { flex: 1 },
  compactContent: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, minHeight: 64 },
  compactIcon: { width: 38, height: 38 },
  compactTitle: { color: colors.text, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 20 },
  compactSub: { color: colors.textSecondary, fontSize: 10 },
});
