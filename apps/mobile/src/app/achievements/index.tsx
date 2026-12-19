import { Award, Coins, Lock, Zap } from 'lucide-react-native';
import { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonList } from '@/components/ui/Skeleton';
import { achievementProgress, sortAchievements } from '@/domain/progression/rules';
import { useAchievements } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

export default function AchievementsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const query = useAchievements();
  const list = useMemo(() => sortAchievements(query.data ?? []), [query.data]);
  const progress = achievementProgress(list);
  const dateFmt = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' });

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.goldHighlight} />}
        >
          <BackHeader
            title={isAr ? 'الإنجازات' : 'Achievements'}
            subtitle={isAr ? 'كل إنجاز بيدي كوينز و XP مرة واحدة بس' : 'Each achievement pays Coins and XP once'}
          />

          {userId && list.length ? (
            <GradientCard variant="highlight" contentStyle={styles.summary}>
              <Award size={22} color={colors.goldHighlight} />
              <View style={styles.flex}>
                <Text style={styles.summaryTitle}>
                  {isAr ? `${progress.earned} من ${progress.total}` : `${progress.earned} of ${progress.total}`}
                </Text>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${Math.round(progress.ratio * 100)}%` }]} />
                </View>
              </View>
            </GradientCard>
          ) : null}
          {!userId ? (
            <Text style={styles.guest}>{isAr ? 'سجّل دخول عشان تكسب الإنجازات.' : 'Sign in to earn achievements.'}</Text>
          ) : null}

          {query.isPending ? (
            <SkeletonList count={6} />
          ) : query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="ribbon-outline" title={isAr ? 'مفيش إنجازات لسه' : 'No achievements yet'} />
          ) : (
            list.map((a) => {
              const earned = Boolean(a.earnedAt);
              return (
                <GradientCard key={a.id} variant={earned ? 'highlight' : 'surface'} contentStyle={styles.item}>
                  <View style={[styles.badge, earned && styles.badgeEarned]}>
                    {earned ? <Award size={20} color={colors.background} /> : <Lock size={18} color={colors.textSecondary} />}
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.title, !earned && styles.locked]}>{isAr ? a.title.ar : a.title.en}</Text>
                    {a.description ? <Text style={styles.desc}>{isAr ? a.description.ar : a.description.en}</Text> : null}
                    <View style={styles.rewards}>
                      {a.coinsReward > 0 ? (
                        <View style={styles.reward}>
                          <Coins size={12} color={colors.goldHighlight} />
                          <Text numeric style={styles.rewardText}>{a.coinsReward}</Text>
                        </View>
                      ) : null}
                      {a.xpReward > 0 ? (
                        <View style={styles.reward}>
                          <Zap size={12} color={colors.primaryHover} />
                          <Text numeric style={styles.rewardText}>{a.xpReward} XP</Text>
                        </View>
                      ) : null}
                      {a.earnedAt ? <Text style={styles.date}>{dateFmt.format(new Date(a.earnedAt))}</Text> : null}
                    </View>
                  </View>
                </GradientCard>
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
  summaryTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, marginBottom: spacing.xs },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill, backgroundColor: colors.goldHighlight },
  guest: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  item: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, alignItems: 'flex-start' },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEarned: { backgroundColor: colors.goldHighlight, borderColor: colors.goldHighlight },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  locked: { color: colors.textSecondary },
  desc: { color: colors.textSecondary, fontSize: fontSize.sm, marginTop: 2 },
  rewards: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rewardText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  date: { color: colors.textSecondary, fontSize: fontSize.xs },
});
