import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { GitCompare, ShieldAlert, Swords, Trophy } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { useHeroes } from '@/db';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

export default function CompeteScreen() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const heroes = useHeroes({});
  const heroCount = heroes.data?.length ?? 133;

  return (
    <Screen title={t('compete.title')} subtitle={t('compete.subtitle')}>
      {/* Ref 06 + 09: Esports Arena Spotlight (Draft Assistant 5v5) */}
      <Animated.View entering={FadeInDown.duration(320)}>
        <Pressable onPress={() => router.push('/draft')} style={({ pressed }) => [pressed && styles.pressed]}>
          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroTopRow}>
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

            <View style={styles.ctaRow}>
              <GradientButton
                label={isAr ? 'ابدأ الدرافت الآن' : 'Launch Draft'}
                variant="gold"
                onPress={() => router.push('/draft')}
              />
            </View>
          </GradientCard>
        </Pressable>
      </Animated.View>

      {/* Ref 03 + 08: 2-Column Glowing Tactical Tools Grid */}
      <Animated.View entering={FadeInDown.delay(90).duration(320)} style={styles.grid}>
        <Pressable
          onPress={() => router.push('/counters')}
          style={({ pressed }) => [styles.gridItem, pressed && styles.pressed]}
        >
          <GradientCard contentStyle={styles.toolCard}>
            <LinearGradient colors={['rgba(239,68,68,0.28)', 'rgba(239,68,68,0.06)']} style={[styles.toolIcon, { borderColor: 'rgba(239,68,68,0.55)' }]}>
              <ShieldAlert size={24} color={colors.danger} />
            </LinearGradient>
            <Text style={styles.toolTitle}>{t('compete.counters')}</Text>
            <Text style={styles.toolDesc} numberOfLines={2}>
              {t('compete.countersDesc')}
            </Text>
          </GradientCard>
        </Pressable>

        <Pressable
          onPress={() => router.push('/compare')}
          style={({ pressed }) => [styles.gridItem, pressed && styles.pressed]}
        >
          <GradientCard contentStyle={styles.toolCard}>
            <LinearGradient colors={['rgba(245,158,11,0.28)', 'rgba(245,158,11,0.06)']} style={[styles.toolIcon, { borderColor: 'rgba(245,158,11,0.55)' }]}>
              <GitCompare size={24} color={colors.goldHighlight} />
            </LinearGradient>
            <Text style={styles.toolTitle}>{t('compete.compare')}</Text>
            <Text style={styles.toolDesc} numberOfLines={2}>
              {t('compete.compareDesc')}
            </Text>
          </GradientCard>
        </Pressable>
      </Animated.View>

      {/* Ref 01 + 07: Playoffs & Community Tournaments Preview */}
      <Animated.View entering={FadeInDown.delay(160).duration(320)}>
        <GradientCard contentStyle={styles.bracketCard}>
          <View style={styles.bracketHeader}>
            <View style={styles.bracketTitleRow}>
              <LinearGradient colors={gradients.gold} style={styles.trophyBadge}>
                <Trophy size={16} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.bracketTitle}>{isAr ? 'بطولات المجتمع والـ Playoffs' : 'Community Playoffs Bracket'}</Text>
                <Text style={styles.bracketSub}>{isAr ? 'تنظيم مباريات BO3 / BO5 وترتيب المجموعات' : 'BO3 / BO5 brackets & group standings'}</Text>
              </View>
            </View>
            <View style={styles.soonPill}>
              <Text style={styles.soonText}>{isAr ? 'قريباً' : 'SOON'}</Text>
            </View>
          </View>

          <View style={styles.bracketPreview}>
            <View style={styles.matchBox}>
              <View style={styles.teamRow}>
                <Ionicons name="shield" size={14} color={colors.goldHighlight} />
                <Text style={styles.teamName}>UPPER BRACKET</Text>
                <Text numeric style={styles.scoreGold}>BO5</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.teamRow}>
                <Ionicons name="flame" size={14} color={colors.primaryHover} />
                <Text style={styles.teamName}>LOWER BRACKET</Text>
                <Text numeric style={styles.scoreMuted}>BO3</Text>
              </View>
            </View>
          </View>
        </GradientCard>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  flex: { flex: 1 },
  heroCard: { padding: spacing.lg, gap: spacing.sm },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.goldHighlight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  goldBadgeText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black, letterSpacing: 0.4 },
  countPill: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.glowBorder,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  countText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  heroTitle: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left', marginTop: spacing.xs },
  heroDesc: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  ctaRow: { flexDirection: 'row', marginTop: spacing.sm },
  grid: { flexDirection: 'row', gap: spacing.md },
  gridItem: { flex: 1 },
  toolCard: { padding: spacing.md, gap: spacing.sm, minHeight: 150 },
  toolIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  toolTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  toolDesc: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18, textAlign: 'left' },
  bracketCard: { padding: spacing.lg, gap: spacing.md },
  bracketHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  bracketTitleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  trophyBadge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  bracketTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  bracketSub: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  soonPill: {
    backgroundColor: colors.goldMuted,
    borderColor: 'rgba(245,158,11,0.45)',
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  soonText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  bracketPreview: { borderRadius: radius.md, overflow: 'hidden' },
  matchBox: {
    backgroundColor: 'rgba(9,9,15,0.72)',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  teamName: { flex: 1, color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, letterSpacing: 0.6, textAlign: 'left' },
  scoreGold: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  scoreMuted: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
