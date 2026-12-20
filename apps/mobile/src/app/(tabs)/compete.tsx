import { useEffect } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  ChevronLeft,
  ChevronRight,
  Compass,
  GitCompare,
  Headphones,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react-native';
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
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/AppText';
import { useHeroes } from '@/db';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

/** Subtle animated watermark background: "Laden - MOBA PRO" */
function AnimatedBrandBackdrop({ reduceMotion }: { reduceMotion: boolean }) {
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      drift.value = 0;
      return;
    }
    drift.value = withRepeat(
      withTiming(1, { duration: 14000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [drift, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: '-18deg' },
      { translateX: (drift.value - 0.5) * 44 },
      { translateY: (drift.value - 0.5) * 18 },
    ],
  }));

  return (
    <View style={styles.watermarkLayer} pointerEvents="none" accessible={false}>
      <Animated.View style={[styles.watermarkInner, animatedStyle]}>
        {[0, 1, 2, 3, 4].map((row) => (
          <View key={row} style={styles.watermarkRow}>
            <Text numeric style={styles.watermarkText}>
              LADEN • MOBA PRO
            </Text>
            <Text numeric style={styles.watermarkText}>
              LADEN • MOBA PRO
            </Text>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

/** 5v5 Esports Draft Stage graphic with tilted cards, ban indicators & glowing VS */
function DraftStageGraphic() {
  return (
    <View style={styles.stageWrap} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="92" viewBox="0 0 320 92" preserveAspectRatio="xMidYMid meet">
        <Defs>
          <SvgGradient id="leftSlot" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.45" />
            <Stop offset="100%" stopColor={colors.surface} stopOpacity="0.95" />
          </SvgGradient>
          <SvgGradient id="rightSlot" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={colors.danger} stopOpacity="0.45" />
            <Stop offset="100%" stopColor={colors.surface} stopOpacity="0.95" />
          </SvgGradient>
          <SvgGradient id="arenaFloor" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0" />
            <Stop offset="50%" stopColor={colors.primaryHover} stopOpacity="0.85" />
            <Stop offset="100%" stopColor={colors.danger} stopOpacity="0" />
          </SvgGradient>
        </Defs>

        {/* Stadium spotlights */}
        <Circle cx="132" cy="8" r="2.5" fill={colors.goldHighlight} opacity="0.7" />
        <Circle cx="144" cy="8" r="2" fill={colors.text} opacity="0.5" />
        <Circle cx="176" cy="8" r="2" fill={colors.text} opacity="0.5" />
        <Circle cx="188" cy="8" r="2.5" fill={colors.danger} opacity="0.7" />

        {/* Arena circular stage floor */}
        <Circle cx="160" cy="76" r="46" fill={colors.primaryMuted} opacity="0.35" />
        <Line x1="12" y1="84" x2="308" y2="84" stroke="url(#arenaFloor)" strokeWidth="2" />

        {/* Left Team 5 Hero Cards */}
        {[8, 35, 62, 89, 116].map((x, idx) => (
          <Rect
            key={`l-${idx}`}
            x={x}
            y="18"
            width="22"
            height="46"
            rx="5"
            fill="url(#leftSlot)"
            stroke={colors.primaryHover}
            strokeWidth="1.1"
          />
        ))}
        {/* Left Ban circles */}
        {[19, 46, 73, 100, 127].map((cx, idx) => (
          <Circle key={`lb-${idx}`} cx={cx} cy="64" r="4.5" fill={colors.background} stroke={colors.primary} strokeWidth="1" />
        ))}

        {/* Center VS Emblem */}
        <Circle cx="160" cy="42" r="17" fill={colors.background} stroke={colors.goldHighlight} strokeWidth="1.6" />
        <Circle cx="160" cy="42" r="12" fill={colors.goldMuted} />

        {/* Right Team 5 Hero Cards */}
        {[182, 209, 236, 263, 290].map((x, idx) => (
          <Rect
            key={`r-${idx}`}
            x={x}
            y="18"
            width="22"
            height="46"
            rx="5"
            fill="url(#rightSlot)"
            stroke={colors.danger}
            strokeWidth="1.1"
          />
        ))}
        {/* Right Ban circles */}
        {[193, 220, 247, 274, 301].map((cx, idx) => (
          <Circle key={`rb-${idx}`} cx={cx} cy="64" r="4.5" fill={colors.background} stroke={colors.danger} strokeWidth="1" />
        ))}
      </Svg>
      <View style={styles.vsBadgeOverlay} pointerEvents="none">
        <Text numeric style={styles.vsText}>
          VS
        </Text>
      </View>
    </View>
  );
}

/** Full Tournament Bracket Tree with Quarter-finals, Semi-finals & Golden Trophy */
function BracketTreeGraphic({ isAr }: { isAr: boolean }) {
  return (
    <View style={styles.bracketSvgWrap} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="96" viewBox="0 0 320 96" preserveAspectRatio="xMidYMid meet">
        {/* Left Quarter-finals */}
        <Rect x="4" y="8" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="4" y="29" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="4" y="54" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="4" y="75" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />

        {/* Left Connectors */}
        <Line x1="62" y1="16" x2="74" y2="16" stroke={colors.primaryHover} strokeWidth="1.3" />
        <Line x1="62" y1="37" x2="74" y2="37" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="74" y1="16" x2="74" y2="37" stroke={colors.primaryHover} strokeWidth="1.3" />
        <Line x1="74" y1="26" x2="86" y2="26" stroke={colors.primaryHover} strokeWidth="1.3" />

        <Line x1="62" y1="62" x2="74" y2="62" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="62" y1="83" x2="74" y2="83" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="74" y1="62" x2="74" y2="83" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="74" y1="72" x2="86" y2="72" stroke={colors.border} strokeWidth="1.2" />

        {/* Left Semi-final */}
        <Rect x="86" y="38" width="46" height="20" rx="4" fill={colors.primaryMuted} stroke={colors.gold} strokeWidth="1.1" />
        <Line x1="132" y1="48" x2="140" y2="48" stroke={colors.goldHighlight} strokeWidth="1.6" />

        {/* Center Championship Trophy Node */}
        <Circle cx="160" cy="48" r="22" fill={colors.goldMuted} stroke={colors.goldHighlight} strokeWidth="1.8" />
        <Circle cx="160" cy="48" r="16" fill={colors.surface} stroke={colors.gold} strokeWidth="1" />

        {/* Right Semi-final */}
        <Line x1="180" y1="48" x2="188" y2="48" stroke={colors.goldHighlight} strokeWidth="1.6" />
        <Rect x="188" y="38" width="46" height="20" rx="4" fill={colors.primaryMuted} stroke={colors.gold} strokeWidth="1.1" />

        {/* Right Connectors */}
        <Line x1="234" y1="26" x2="246" y2="26" stroke={colors.primaryHover} strokeWidth="1.3" />
        <Line x1="246" y1="16" x2="246" y2="37" stroke={colors.primaryHover} strokeWidth="1.3" />
        <Line x1="246" y1="16" x2="258" y2="16" stroke={colors.primaryHover} strokeWidth="1.3" />
        <Line x1="246" y1="37" x2="258" y2="37" stroke={colors.border} strokeWidth="1.2" />

        <Line x1="234" y1="72" x2="246" y2="72" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="246" y1="62" x2="246" y2="83" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="246" y1="62" x2="258" y2="62" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="246" y1="83" x2="258" y2="83" stroke={colors.border} strokeWidth="1.2" />

        {/* Right Quarter-finals */}
        <Rect x="258" y="8" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="258" y="29" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="258" y="54" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="258" y="75" width="58" height="17" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
      </Svg>

      <View style={styles.bracketTrophyOverlay} pointerEvents="none">
        <Trophy size={20} color={colors.goldHighlight} />
      </View>

      <View style={styles.bracketLabelsRow} pointerEvents="none">
        <Text style={styles.bracketStageLabel}>{isAr ? 'الربع النهائي' : 'QF'}</Text>
        <Text style={styles.bracketStageLabel}>{isAr ? 'النهائي' : 'FINAL'}</Text>
        <Text style={styles.bracketStageLabel}>{isAr ? 'الربع النهائي' : 'QF'}</Text>
      </View>
    </View>
  );
}

type HudPodProps = {
  title: string;
  subtitle: string;
  accentColor: string;
  accentBg: string;
  icon: React.ReactNode;
  onPress: () => void;
};

/** Chamfered Esports HUD Pod */
function HudPod({ title, subtitle, accentColor, accentBg, icon, onPress }: HudPodProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.podItem, pressed && styles.pressed]}
    >
      <LinearGradient colors={gradients.card} style={styles.podCard}>
        {/* Top glowing esports bar */}
        <View style={[styles.podTopBar, { backgroundColor: accentColor }]} />
        <View style={styles.podRow}>
          <View style={[styles.podIconBox, { backgroundColor: accentBg, borderColor: accentColor }]}>{icon}</View>
          <View style={styles.flex}>
            <Text style={styles.podTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.podSub} numberOfLines={2}>
              {subtitle}
            </Text>
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export default function CompeteScreen() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const reduceMotion = useReducedMotion();
  const heroes = useHeroes({});
  const heroCount = heroes.data?.length ?? 133;

  const openTournaments = () => router.push('/tournaments' as Href);
  const ChevronIcon = isAr ? ChevronLeft : ChevronRight;
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const enterHeader = reduceMotion ? undefined : FadeInDown.duration(260);
  const enterHero = reduceMotion ? undefined : FadeInDown.delay(60).duration(300);
  const enterArena = reduceMotion ? undefined : FadeInDown.delay(120).duration(300);
  const enterGrid1 = reduceMotion ? undefined : FadeInDown.delay(170).duration(300);
  const enterGrid2 = reduceMotion ? undefined : FadeInDown.delay(220).duration(300);

  return (
    <Screen>
      <AnimatedBrandBackdrop reduceMotion={reduceMotion} />

      {/* 1. Custom Esports Header: Title + Rank Emblem + Search & Notifications */}
      <Animated.View entering={enterHeader} style={styles.esportsHeader}>
        <View style={styles.headerTopRow}>
          <View style={styles.flex}>
            <Text style={styles.arenaTitle}>{t('compete.title')}</Text>
            <View style={styles.tickerPill}>
              <View style={styles.tickerDot} />
              <Text style={styles.tickerText} numberOfLines={1}>
                {isAr ? 'بطولة MOBA PRO الكبرى • مباشر الآن' : 'MOBA PRO Major • Live Arena'}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/search' as Href)}
              accessibilityRole="button"
              accessibilityLabel={isAr ? 'بحث' : 'Search'}
              style={({ pressed }) => [styles.iconCircleBtn, pressed && styles.pressed]}
            >
              <Search size={18} color={colors.text} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/notifications' as Href)}
              accessibilityRole="button"
              accessibilityLabel={isAr ? 'الإشعارات' : 'Notifications'}
              style={({ pressed }) => [styles.iconCircleBtn, pressed && styles.pressed]}
            >
              <Bell size={18} color={colors.text} />
              <View style={styles.notifDotBadge} />
            </Pressable>

            <View style={styles.rankBadgeWrap}>
              <LinearGradient colors={gradients.gold} style={styles.rankEmblem}>
                <Shield size={16} color={colors.background} />
              </LinearGradient>
              <Text numeric style={styles.rankLabel}>
                PRO
              </Text>
            </View>
          </View>
        </View>
      </Animated.View>

      {/* 2. Esports Draft Stage Card */}
      <Animated.View entering={enterHero}>
        <Pressable
          onPress={() => router.push('/draft')}
          accessibilityRole="button"
          accessibilityLabel={t('compete.draft')}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <LinearGradient colors={gradients.highlight} style={styles.stageCard}>
            <LinearGradient
              colors={[colors.primary, colors.goldHighlight, colors.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topAccentBar}
            />

            <View style={styles.stageHeaderRow}>
              <View style={styles.goldBadge}>
                <Swords size={12} color={colors.background} strokeWidth={2.5} />
                <Text style={styles.goldBadgeText}>{isAr ? 'مساعد الدرافت الذكي' : 'SMART 5v5 DRAFT'}</Text>
              </View>
              <View style={styles.countPill}>
                <Text numeric style={styles.countText}>
                  {heroCount} {isAr ? 'بطل' : 'Heroes'}
                </Text>
              </View>
            </View>

            <DraftStageGraphic />

            <View style={styles.stageFooterRow}>
              <Pressable
                onPress={() => router.push('/draft')}
                accessibilityRole="button"
                accessibilityLabel={isAr ? 'ابدأ الدرافت الآن' : 'Launch Draft'}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
                <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.draftCtaBtn}>
                  <Text style={styles.draftCtaText}>{isAr ? 'ابدأ الدرافت الآن' : 'Launch Draft'}</Text>
                  <ArrowIcon size={15} color={colors.background} strokeWidth={2.5} />
                </LinearGradient>
              </Pressable>

              <Text style={styles.stageDescMini} numberOfLines={2}>
                {t('compete.draftDesc')}
              </Text>
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>

      {/* 3. Tournaments Arena & Bracket Hub */}
      <Animated.View entering={enterArena}>
        <Pressable
          onPress={openTournaments}
          accessibilityRole="button"
          accessibilityLabel={isAr ? 'ساحة البطولات' : 'Tournaments Arena'}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <LinearGradient colors={gradients.card} style={styles.arenaCard}>
            <LinearGradient
              colors={[colors.goldHighlight, colors.primaryHover, colors.goldHighlight]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topAccentBar}
            />

            <View style={styles.bracketHeader}>
              <View style={styles.flex}>
                <Text style={styles.bracketTitle}>{isAr ? 'ساحة البطولات' : 'Tournaments Arena'}</Text>
                <Text style={styles.bracketSub}>
                  {isAr ? 'تسجيل 1v1 و 5v5، نتائج مباشرة، وتحكيم رسمي' : '1v1 & 5v5 brackets & official refereeing'}
                </Text>
              </View>
              <View style={styles.livePill}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>{isAr ? 'مفتوح' : 'LIVE'}</Text>
              </View>
            </View>

            <BracketTreeGraphic isAr={isAr} />

            {/* Chamfered Gold Enter Arena Button */}
            <Pressable
              onPress={openTournaments}
              accessibilityRole="button"
              accessibilityLabel={isAr ? 'دخول ساحة البطولات' : 'Enter Tournaments Arena'}
              style={({ pressed }) => [styles.chamferBtnWrap, pressed && styles.pressed]}
            >
              <Svg style={StyleSheet.absoluteFill} viewBox="0 0 320 56" preserveAspectRatio="none">
                <Defs>
                  <SvgGradient id="goldBtnGrad" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0%" stopColor={colors.gold} />
                    <Stop offset="50%" stopColor={colors.goldHighlight} />
                    <Stop offset="100%" stopColor={colors.gold} />
                  </SvgGradient>
                </Defs>
                <Polygon
                  points="14,2 306,2 318,28 306,54 14,54 2,28"
                  fill="url(#goldBtnGrad)"
                  stroke={colors.text}
                  strokeOpacity="0.35"
                  strokeWidth="1.2"
                />
              </Svg>
              <View style={styles.chamferBtnContent}>
                <Trophy size={18} color={colors.background} />
                <Text style={styles.chamferBtnText}>{isAr ? 'دخول ساحة البطولات' : 'Enter Tournaments Arena'}</Text>
                <Sparkles size={15} color={colors.background} />
              </View>
            </Pressable>

            <View style={styles.specsRow}>
              <View style={styles.specChipGold}>
                <Text numeric style={styles.specChipGoldText}>
                  BO3 / BO5
                </Text>
              </View>
              <View style={styles.specChip}>
                <Text numeric style={styles.specChipText}>
                  {isAr ? '5v5 فرق' : '5v5 TEAMS'}
                </Text>
              </View>
              <View style={styles.specChip}>
                <Text numeric style={styles.specChipText}>
                  {isAr ? '1v1 سولو' : '1v1 SOLO'}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>

      {/* 4. Teams & LFG HUD Pods */}
      <Animated.View entering={enterGrid1} style={styles.grid}>
        <HudPod
          title={isAr ? 'إدارة الفرق 5v5' : 'Teams 5v5'}
          subtitle={isAr ? 'تيمك جاهز للمنافسة؟' : 'Build & manage your roster'}
          accentColor={colors.primaryHover}
          accentBg={colors.primaryMuted}
          icon={<Users size={20} color={colors.primaryHover} />}
          onPress={() => router.push('/teams' as Href)}
        />
        <HudPod
          title={isAr ? 'البحث عن لاعبين LFG' : 'Find Players LFG'}
          subtitle={isAr ? 'اعثر على فريق أو لاعب' : 'Match with active players'}
          accentColor={colors.success}
          accentBg={colors.successMuted}
          icon={<Compass size={20} color={colors.success} />}
          onPress={() => router.push('/lfg' as Href)}
        />
      </Animated.View>

      {/* 5. Counters & Missions HUD Pods */}
      <Animated.View entering={enterGrid2} style={styles.grid}>
        <HudPod
          title={t('compete.counters')}
          subtitle={t('compete.countersDesc')}
          accentColor={colors.danger}
          accentBg={colors.dangerMuted}
          icon={<ShieldAlert size={20} color={colors.danger} />}
          onPress={() => router.push('/counters')}
        />
        <HudPod
          title={isAr ? 'مهام الـ XP والموسم' : 'XP Missions'}
          subtitle={isAr ? 'أكمل المهام واجمع الجوائز' : 'Complete quests & earn XP'}
          accentColor={colors.goldHighlight}
          accentBg={colors.goldMuted}
          icon={<Award size={20} color={colors.goldHighlight} />}
          onPress={() => router.push('/missions' as Href)}
        />
      </Animated.View>

      {/* 6. Compare Heroes & Support Compact Bars */}
      <Animated.View entering={enterGrid2} style={styles.compactStack}>
        <Pressable
          onPress={() => router.push('/compare')}
          accessibilityRole="button"
          accessibilityLabel={t('compete.compare')}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <LinearGradient colors={gradients.card} style={styles.compactBar}>
            <View style={[styles.compactIconBox, { backgroundColor: colors.goldMuted, borderColor: colors.gold }]}>
              <GitCompare size={18} color={colors.goldHighlight} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.compactTitle}>{t('compete.compare')}</Text>
              <Text style={styles.compactSub} numberOfLines={1}>
                {t('compete.compareDesc')}
              </Text>
            </View>
            <ChevronIcon size={18} color={colors.textSecondary} />
          </LinearGradient>
        </Pressable>

        <Pressable
          onPress={() => router.push('/support' as Href)}
          accessibilityRole="button"
          accessibilityLabel={isAr ? 'مركز الدعم والتذاكر اللحظية' : 'Support Center & Tickets'}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <LinearGradient colors={gradients.card} style={styles.compactBar}>
            <View style={[styles.compactIconBox, { backgroundColor: colors.primaryMuted, borderColor: colors.glowBorder }]}>
              <Headphones size={18} color={colors.primaryHover} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.compactTitle}>
                {isAr ? 'مركز الدعم والتذاكر اللحظية' : 'Support Center & Tickets'}
              </Text>
              <Text style={styles.compactSub} numberOfLines={1}>
                {isAr ? 'التذاكر، المساعدة، وتحكيم المباريات' : 'Tickets, help & match disputes'}
              </Text>
            </View>
            <ChevronIcon size={18} color={colors.textSecondary} />
          </LinearGradient>
        </Pressable>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  flex: { flex: 1 },

  /* Animated Brand Watermark Background */
  watermarkLayer: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    overflow: 'hidden',
    zIndex: 0,
  },
  watermarkInner: {
    position: 'absolute',
    top: -40,
    left: -80,
    right: -80,
    bottom: -40,
    justifyContent: 'space-around',
    opacity: 0.05,
  },
  watermarkRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: spacing.xxl,
  },
  watermarkText: {
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.black,
    letterSpacing: 4,
  },

  /* Custom Esports Header */
  esportsHeader: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  arenaTitle: {
    color: colors.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.black,
    textAlign: 'left',
  },
  tickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: colors.surface,
    borderColor: colors.glowBorder,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    marginTop: 4,
  },
  tickerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.goldHighlight,
  },
  tickerText: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifDotBadge: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
    borderWidth: 1,
    borderColor: colors.background,
  },
  rankBadgeWrap: {
    alignItems: 'center',
    gap: 2,
  },
  rankEmblem: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.goldHighlight,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.glow,
  },
  rankLabel: {
    color: colors.goldHighlight,
    fontSize: 9,
    fontWeight: fontWeight.black,
    letterSpacing: 0.8,
  },

  /* Shared Top Accent Bar */
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2.5,
  },

  /* Draft Stage Card */
  stageCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    padding: spacing.lg,
    gap: spacing.sm,
    overflow: 'hidden',
    ...shadow.glow,
  },
  stageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.goldHighlight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  goldBadgeText: {
    color: colors.background,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.black,
    letterSpacing: 0.4,
  },
  countPill: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.glowBorder,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  countText: {
    color: colors.text,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  stageWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: spacing.xs,
  },
  vsBadgeOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsText: {
    color: colors.goldHighlight,
    fontSize: fontSize.md,
    fontWeight: fontWeight.black,
    letterSpacing: 1,
  },
  stageFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  draftCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.goldHighlight,
  },
  draftCtaText: {
    color: colors.background,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.black,
  },
  stageDescMini: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 17,
    textAlign: 'left',
  },

  /* Tournaments Arena Card */
  arenaCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
    ...shadow.card,
  },
  bracketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  bracketTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.black,
    textAlign: 'left',
  },
  bracketSub: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    textAlign: 'left',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.successMuted,
    borderColor: colors.success,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  liveText: {
    color: colors.success,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.black,
  },
  bracketSvgWrap: {
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bracketTrophyOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 18,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bracketLabelsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginTop: 2,
  },
  bracketStageLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: fontWeight.bold,
  },

  /* Chamfered Gold Arena Button */
  chamferBtnWrap: {
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  chamferBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  chamferBtnText: {
    color: colors.background,
    fontSize: fontSize.md,
    fontWeight: fontWeight.black,
  },
  specsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  specChipGold: {
    backgroundColor: colors.goldMuted,
    borderColor: colors.gold,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  specChipGoldText: {
    color: colors.goldHighlight,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.black,
  },
  specChip: {
    backgroundColor: colors.chip,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  specChipText: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },

  /* HUD Pods Grid */
  grid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  podItem: {
    flex: 1,
  },
  podCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    minHeight: 88,
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadow.card,
  },
  podTopBar: {
    position: 'absolute',
    top: 0,
    left: spacing.md,
    right: spacing.md,
    height: 2,
    opacity: 0.9,
  },
  podRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  podIconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podTitle: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    textAlign: 'left',
  },
  podSub: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 16,
    textAlign: 'left',
    marginTop: 2,
  },

  /* Compact Bars */
  compactStack: {
    gap: spacing.sm,
  },
  compactBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 58,
    ...shadow.card,
  },
  compactIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTitle: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    textAlign: 'left',
  },
  compactSub: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    textAlign: 'left',
  },
});