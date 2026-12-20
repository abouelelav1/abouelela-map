import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import {
  Award,
  Bell,
  ChevronLeft,
  ChevronRight,
  Compass,
  GitCompare,
  Headphones,
  ShieldAlert,
  Swords,
  Trophy,
  Users,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { useHeroes } from '@/db';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

function DraftStageGraphic() {
  return (
    <View style={styles.stageWrap} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="68" viewBox="0 0 320 68" preserveAspectRatio="xMidYMid meet">
        <Defs>
          <SvgGradient id="stageBlue" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.45" />
            <Stop offset="100%" stopColor={colors.surfaceAlt} stopOpacity="0.9" />
          </SvgGradient>
          <SvgGradient id="stageRed" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={colors.danger} stopOpacity="0.4" />
            <Stop offset="100%" stopColor={colors.surfaceAlt} stopOpacity="0.9" />
          </SvgGradient>
          <SvgGradient id="stageFloor" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0" />
            <Stop offset="50%" stopColor={colors.primaryHover} stopOpacity="0.45" />
            <Stop offset="100%" stopColor={colors.danger} stopOpacity="0" />
          </SvgGradient>
        </Defs>

        {/* Glowing arena floor line */}
        <Line x1="12" y1="62" x2="308" y2="62" stroke="url(#stageFloor)" strokeWidth="2" />

        {/* Left Team 5 Slots */}
        {[8, 34, 60, 86, 112].map((x, idx) => (
          <Rect
            key={`l-${idx}`}
            x={x}
            y="10"
            width="20"
            height="38"
            rx="5"
            fill="url(#stageBlue)"
            stroke={colors.glowBorder}
            strokeWidth="1"
          />
        ))}

        {/* Center VS Emblem */}
        <Circle cx="160" cy="30" r="16" fill={colors.surface} stroke={colors.goldHighlight} strokeWidth="1.5" />
        <Circle cx="160" cy="30" r="11" fill={colors.goldMuted} />

        {/* Right Team 5 Slots */}
        {[188, 214, 240, 266, 292].map((x, idx) => (
          <Rect
            key={`r-${idx}`}
            x={x}
            y="10"
            width="20"
            height="38"
            rx="5"
            fill="url(#stageRed)"
            stroke={colors.dangerMuted}
            strokeWidth="1"
          />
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

function BracketTreeGraphic() {
  return (
    <View style={styles.bracketSvgWrap} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="78" viewBox="0 0 320 78" preserveAspectRatio="xMidYMid meet">
        {/* Left Quarter-finals */}
        <Rect x="4" y="6" width="54" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="4" y="28" width="54" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="4" y="54" width="54" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />

        {/* Left Connectors */}
        <Line x1="58" y1="14" x2="72" y2="14" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="58" y1="36" x2="72" y2="36" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="72" y1="14" x2="72" y2="36" stroke={colors.primary} strokeWidth="1.2" />
        <Line x1="72" y1="25" x2="86" y2="25" stroke={colors.primary} strokeWidth="1.2" />
        <Line x1="58" y1="62" x2="86" y2="62" stroke={colors.border} strokeWidth="1.2" />

        {/* Left Semi-final */}
        <Rect x="86" y="17" width="46" height="16" rx="4" fill={colors.primaryMuted} stroke={colors.glowBorder} strokeWidth="1" />
        <Rect x="86" y="54" width="46" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Line x1="132" y1="25" x2="142" y2="25" stroke={colors.gold} strokeWidth="1.5" />
        <Line x1="132" y1="62" x2="142" y2="62" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="142" y1="25" x2="142" y2="62" stroke={colors.gold} strokeWidth="1.2" />

        {/* Center Trophy Node */}
        <Circle cx="160" cy="40" r="18" fill={colors.goldMuted} stroke={colors.goldHighlight} strokeWidth="1.5" />

        {/* Right Connectors */}
        <Line x1="178" y1="25" x2="188" y2="25" stroke={colors.gold} strokeWidth="1.5" />
        <Line x1="178" y1="62" x2="188" y2="62" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="178" y1="25" x2="178" y2="62" stroke={colors.gold} strokeWidth="1.2" />

        {/* Right Semi-final */}
        <Rect x="188" y="17" width="46" height="16" rx="4" fill={colors.primaryMuted} stroke={colors.glowBorder} strokeWidth="1" />
        <Rect x="188" y="54" width="46" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Line x1="234" y1="25" x2="248" y2="25" stroke={colors.primary} strokeWidth="1.2" />
        <Line x1="248" y1="14" x2="248" y2="36" stroke={colors.primary} strokeWidth="1.2" />
        <Line x1="248" y1="14" x2="262" y2="14" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="248" y1="36" x2="262" y2="36" stroke={colors.border} strokeWidth="1.2" />
        <Line x1="234" y1="62" x2="262" y2="62" stroke={colors.border} strokeWidth="1.2" />

        {/* Right Quarter-finals */}
        <Rect x="262" y="6" width="54" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="262" y="28" width="54" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
        <Rect x="262" y="54" width="54" height="16" rx="4" fill={colors.surfaceAlt} stroke={colors.border} strokeWidth="1" />
      </Svg>
      <View style={styles.bracketTrophyOverlay} pointerEvents="none">
        <Trophy size={18} color={colors.goldHighlight} />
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

function HudPod({ title, subtitle, accentColor, accentBg, icon, onPress }: HudPodProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.podItem, pressed && styles.pressed]}
    >
      <LinearGradient colors={gradients.card} style={[styles.podCard, { borderColor: colors.border }]}>
        <View style={[styles.podTopGlow, { backgroundColor: accentColor }]} />
        <View style={styles.podHeader}>
          <View style={[styles.podIconBox, { backgroundColor: accentBg, borderColor: accentColor }]}>{icon}</View>
        </View>
        <Text style={styles.podTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.podSub} numberOfLines={2}>
          {subtitle}
        </Text>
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

  const enterHero = reduceMotion ? undefined : FadeInDown.duration(300);
  const enterArena = reduceMotion ? undefined : FadeInDown.delay(70).duration(300);
  const enterGrid1 = reduceMotion ? undefined : FadeInDown.delay(130).duration(300);
  const enterGrid2 = reduceMotion ? undefined : FadeInDown.delay(180).duration(300);
  const enterGrid3 = reduceMotion ? undefined : FadeInDown.delay(230).duration(300);

  return (
    <Screen title={t('compete.title')} subtitle={t('compete.subtitle')}>
      {/* 1. Esports Draft Stage Card */}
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
                <Text style={styles.goldBadgeText}>{isAr ? 'مساعد الدرافت 5v5' : '5v5 DRAFT ARENA'}</Text>
              </View>
              <View style={styles.countPill}>
                <Text numeric style={styles.countText}>
                  {heroCount} {isAr ? 'بطل' : 'Heroes'}
                </Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>{t('compete.draft')}</Text>
            <Text style={styles.heroDesc}>{t('compete.draftDesc')}</Text>

            <DraftStageGraphic />

            <View style={styles.ctaRow}>
              <GradientButton
                label={isAr ? 'ابدأ الدرافت الآن' : 'Launch Draft'}
                variant="gold"
                onPress={() => router.push('/draft')}
              />
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>

      {/* 2. Tournaments Arena & Bracket Hub */}
      <Animated.View entering={enterArena}>
        <Pressable
          onPress={openTournaments}
          accessibilityRole="button"
          accessibilityLabel={isAr ? 'ساحة البطولات' : 'Tournaments Arena'}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <LinearGradient colors={gradients.card} style={styles.arenaCard}>
            <LinearGradient
              colors={[colors.goldHighlight, colors.primary, colors.goldHighlight]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.topAccentBar}
            />

            <View style={styles.bracketHeader}>
              <View style={styles.bracketTitleRow}>
                <LinearGradient colors={gradients.gold} style={styles.trophyBadge}>
                  <Trophy size={16} color={colors.background} />
                </LinearGradient>
                <View style={styles.flex}>
                  <Text style={styles.bracketTitle}>
                    {isAr ? 'بطولات MOBA PRO وجداول المواجهات' : 'MOBA PRO Tournaments & Brackets'}
                  </Text>
                  <Text style={styles.bracketSub}>
                    {isAr
                      ? 'تسجيل 1v1 و 5v5، نتائج مباشرة، وتحكيم رسمي'
                      : '1v1 & 5v5 registration, live brackets & match reporting'}
                  </Text>
                </View>
              </View>
              <View style={styles.livePill}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>{isAr ? 'مفتوح' : 'LIVE'}</Text>
              </View>
            </View>

            <BracketTreeGraphic />

            <View style={styles.specsRow}>
              <View style={styles.specChipGold}>
                <Text numeric style={styles.specChipGoldText}>
                  BO3 / BO5
                </Text>
              </View>
              <View style={styles.specChip}>
                <Text numeric style={styles.specChipText}>
                  5v5 & 1v1
                </Text>
              </View>
              <View style={styles.specChip}>
                <Text style={styles.specChipText}>{isAr ? 'خروج المغلوب' : 'SINGLE ELIM'}</Text>
              </View>
            </View>

            <GradientButton
              label={isAr ? 'دخول ساحة البطولات' : 'Enter Tournaments Arena'}
              variant="gold"
              onPress={openTournaments}
            />
          </LinearGradient>
        </Pressable>
      </Animated.View>

      {/* 3. Tactical Tools HUD Pods (Counters & Compare) */}
      <Animated.View entering={enterGrid1} style={styles.grid}>
        <HudPod
          title={t('compete.counters')}
          subtitle={t('compete.countersDesc')}
          accentColor={colors.danger}
          accentBg={colors.dangerMuted}
          icon={<ShieldAlert size={20} color={colors.danger} />}
          onPress={() => router.push('/counters')}
        />
        <HudPod
          title={t('compete.compare')}
          subtitle={t('compete.compareDesc')}
          accentColor={colors.goldHighlight}
          accentBg={colors.goldMuted}
          icon={<GitCompare size={20} color={colors.goldHighlight} />}
          onPress={() => router.push('/compare')}
        />
      </Animated.View>

      {/* 4. Teams & LFG HUD Pods */}
      <Animated.View entering={enterGrid2} style={styles.grid}>
        <HudPod
          title={isAr ? 'إدارة الفرق (5v5)' : 'Manage Teams (5v5)'}
          subtitle={isAr ? 'أنشئ فريقك وادعُ أصدقاءك للمنافسة' : 'Build your 5v5 roster & manage invites'}
          accentColor={colors.primaryHover}
          accentBg={colors.primaryMuted}
          icon={<Users size={20} color={colors.primaryHover} />}
          onPress={() => router.push('/teams' as Href)}
        />
        <HudPod
          title={isAr ? 'البحث عن لاعبين (LFG)' : 'Find Players (LFG)'}
          subtitle={isAr ? 'اعثر على لاعبين وفرق جاهزة للعب' : 'Match with active players & teams'}
          accentColor={colors.success}
          accentBg={colors.successMuted}
          icon={<Compass size={20} color={colors.success} />}
          onPress={() => router.push('/lfg' as Href)}
        />
      </Animated.View>

      {/* 5. Missions & Support HUD Pods */}
      <Animated.View entering={enterGrid3} style={styles.grid}>
        <HudPod
          title={isAr ? 'مهام الـ XP والموسم' : 'XP Missions & Season'}
          subtitle={isAr ? 'أكمل المهام واجمع الكوينز والـ XP' : 'Complete quests for XP & rewards'}
          accentColor={colors.gold}
          accentBg={colors.goldMuted}
          icon={<Award size={20} color={colors.goldHighlight} />}
          onPress={() => router.push('/missions' as Href)}
        />
        <HudPod
          title={isAr ? 'مركز الدعم الفني' : 'Support & Tickets'}
          subtitle={isAr ? 'التذاكر، المساعدة، وتحكيم المباريات' : 'Tickets, help & match disputes'}
          accentColor={colors.primary}
          accentBg={colors.primaryMuted}
          icon={<Headphones size={20} color={colors.primaryHover} />}
          onPress={() => router.push('/support' as Href)}
        />
      </Animated.View>

      {/* 6. Compact Live Notifications Bar */}
      <Animated.View entering={enterGrid3}>
        <Pressable
          onPress={() => router.push('/notifications' as Href)}
          accessibilityRole="button"
          accessibilityLabel={isAr ? 'الإشعارات والتنبيهات اللحظية' : 'Live Notifications Inbox'}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <LinearGradient colors={gradients.card} style={styles.notifBar}>
            <View style={styles.notifIconBox}>
              <Bell size={18} color={colors.primaryHover} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.notifTitle}>
                {isAr ? 'الإشعارات والتنبيهات اللحظية' : 'Live Notifications Inbox'}
              </Text>
              <Text style={styles.notifSub}>
                {isAr ? 'تنبيهات المباريات، الدعوات، والتحديثات' : 'Match alerts, team invites & updates'}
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
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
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
  heroTitle: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: fontWeight.black,
    textAlign: 'left',
    marginTop: spacing.xs,
  },
  heroDesc: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
    textAlign: 'left',
  },
  stageWrap: {
    marginTop: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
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
    fontSize: fontSize.sm,
    fontWeight: fontWeight.black,
    letterSpacing: 0.8,
  },
  ctaRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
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
  bracketTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  trophyBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bracketTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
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
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bracketTrophyOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  specsRow: {
    flexDirection: 'row',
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
    padding: spacing.md,
    gap: spacing.xs,
    minHeight: 132,
    overflow: 'hidden',
    ...shadow.card,
  },
  podTopGlow: {
    position: 'absolute',
    top: 0,
    left: spacing.lg,
    right: spacing.lg,
    height: 2,
    borderBottomLeftRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
    opacity: 0.85,
  },
  podHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  podIconBox: {
    width: 40,
    height: 40,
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
    lineHeight: 17,
    textAlign: 'left',
  },

  /* Notifications Bar */
  notifBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 60,
    ...shadow.card,
  },
  notifIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primaryMuted,
    borderColor: colors.glowBorder,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTitle: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    textAlign: 'left',
  },
  notifSub: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    textAlign: 'left',
  },
});