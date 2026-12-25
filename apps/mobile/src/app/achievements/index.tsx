import { LinearGradient } from 'expo-linear-gradient';
import { Award, CheckCircle2, Coins, Lock, Zap } from 'lucide-react-native';
import { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GlowRing } from '@/components/ui/GlowRing';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonList } from '@/components/ui/Skeleton';
import { achievementProgress, sortAchievements } from '@/domain/progression/rules';
import { useAchievements } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

export default function AchievementsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const query = useAchievements();
  const list = useMemo(() => sortAchievements(query.data ?? []), [query.data]);
  const progress = achievementProgress(list);
  const pct = Math.round(progress.ratio * 100);
  const dateFmt = new Intl.DateTimeFormat(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium' });

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldHighlight} />}
        >
          <BackHeader
            title={isAr ? 'الإنجازات' : 'Achievements'}
            subtitle={isAr ? 'كل إنجاز بيدي كوينز و XP مرة واحدة بس' : 'Each achievement pays Coins and XP once'}
          />

          {userId && list.length ? (
            <Animated.View entering={FadeInDown.duration(260)}>
              <GradientCard variant="highlight" glow contentStyle={styles.summary}>
                <GlowRing size={50} color={colors.goldHighlight}>
                  <LinearGradient colors={gradients.gold} style={styles.summaryIcon}>
                    <Award size={20} color={colors.background} />
                  </LinearGradient>
                </GlowRing>
                <View style={styles.flex}>
                  <View style={styles.summaryHead}>
                    <Text style={styles.summaryTitle}>
                      {isAr ? `${progress.earned} من ${progress.total} مكتمل` : `${progress.earned} of ${progress.total} unlocked`}
                    </Text>
                    <View style={styles.pctPill}>
                      <Text numeric style={styles.pctText}>
                        {pct}%
                      </Text>
                    </View>
                  </View>
                  <View style={styles.track}>
                    <LinearGradient
                      colors={gradients.gold}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[styles.fill, { width: `${Math.max(pct, pct > 0 ? 6 : 0)}%` }]}
                    />
                  </View>
                </View>
              </GradientCard>
            </Animated.View>
          ) : null}

          {!userId ? (
            <GradientCard contentStyle={styles.guestCard}>
              <Text style={styles.guest}>{isAr ? 'سجّل دخول عشان تكسب الإنجازات والمكافآت.' : 'Sign in to unlock achievements and rewards.'}</Text>
            </GradientCard>
          ) : null}

          {query.isPending ? (
            <SkeletonList count={6} />
          ) : query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="ribbon-outline" title={isAr ? 'مفيش إنجازات لسه' : 'No achievements yet'} />
          ) : (
            list.map((a, idx) => {
              const earned = Boolean(a.earnedAt);
              return (
                <Animated.View key={a.id} entering={FadeInDown.delay(Math.min(idx * 40, 240)).duration(220)}>
                  <GradientCard variant={earned ? 'highlight' : 'surface'} glow={earned} contentStyle={styles.item}>
                    {earned ? (
                      <LinearGradient colors={gradients.gold} style={[styles.badge, shadow.glow]}>
                        <Award size={20} color={colors.background} />
                      </LinearGradient>
                    ) : (
                      <View style={styles.badgeLocked}>
                        <Lock size={18} color={colors.textMuted} />
                      </View>
                    )}

                    <View style={styles.flex}>
                      <View style={styles.titleRow}>
                        <Text style={[styles.title, !earned && styles.locked]} numberOfLines={1}>
                          {isAr ? a.title.ar : a.title.en}
                        </Text>
                        {earned ? <CheckCircle2 size={16} color={colors.success} /> : null}
                      </View>
                      {a.description ? <Text style={styles.desc}>{isAr ? a.description.ar : a.description.en}</Text> : null}

                      <View style={styles.rewards}>
                        {a.coinsReward > 0 ? (
                          <View style={styles.coinPill}>
                            <Coins size={12} color={colors.goldHighlight} />
                            <Text numeric style={styles.coinText}>
                              +{a.coinsReward}
                            </Text>
                          </View>
                        ) : null}
                        {a.xpReward > 0 ? (
                          <View style={styles.xpPill}>
                            <Zap size={12} color={colors.primaryHover} />
                            <Text numeric style={styles.xpText}>
                              +{a.xpReward} XP
                            </Text>
                          </View>
                        ) : null}
                        {a.earnedAt ? <Text style={styles.date}>{dateFmt.format(new Date(a.earnedAt))}</Text> : null}
                      </View>
                    </View>
                  </GradientCard>
                </Animated.View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  summaryIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  summaryHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  summaryTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  pctPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
  },
  pctText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.chip, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
  guestCard: { padding: spacing.md },
  guest: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  item: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, alignItems: 'flex-start' },
  badge: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badgeLocked: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  title: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  locked: { color: colors.textSecondary },
  desc: { color: colors.textSecondary, fontSize: fontSize.sm, marginTop: 2, textAlign: 'left' },
  rewards: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  coinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
  },
  coinText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
  },
  xpText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  date: { color: colors.textMuted, fontSize: fontSize.xs, marginStart: spacing.xs },
});
