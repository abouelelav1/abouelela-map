import type { CosmeticItem } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Crown, Medal, Trophy } from 'lucide-react-native';
import { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AvatarWithBorder } from '@/components/cosmetics/AvatarWithBorder';
import { AccountMark } from '@/components/ui/AccountMark';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonList } from '@/components/ui/Skeleton';
import { formatPlayerNumber, myRank, type LeaderboardEntry } from '@/domain/progression/rules';
import { useWornBorders } from '@/features/cosmetics/hooks';
import { useMyPlayerCard, useXpLeaderboard } from '@/features/progression/hooks';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

const PODIUM_COLORS = [colors.goldHighlight, colors.textSecondary, colors.gold] as const;

export default function LeaderboardScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const board = useXpLeaderboard();
  const { playerNumber } = useMyPlayerCard();
  const entries = useMemo(() => board.data ?? [], [board.data]);
  const borderOf = useWornBorders(useMemo(() => entries.map((e) => e.playerNumber), [entries]));
  const mine = myRank(entries, playerNumber);
  const showPodium = entries.length >= 3;
  const podium = showPodium ? [entries[1]!, entries[0]!, entries[2]!] : [];
  const listData = showPodium ? entries.slice(3) : entries;

  const openPlayer = (num: number) => router.push(`/player/${num}` as Href);

  const renderItem = ({ item, index }: { item: LeaderboardEntry; index: number }) => {
    const isMe = item.playerNumber === playerNumber;
    const podiumColor = item.rank <= 3 ? PODIUM_COLORS[item.rank - 1] : null;
    const Icon = item.rank === 1 ? Crown : item.rank <= 3 ? Medal : null;
    return (
      <Animated.View entering={FadeInDown.delay(Math.min(index * 30, 240)).duration(220)}>
        <Pressable
          onPress={() => openPlayer(item.playerNumber)}
          accessibilityRole="link"
          accessibilityLabel={`${item.displayName} ${formatPlayerNumber(item.playerNumber)}`}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <GradientCard variant={isMe ? 'highlight' : 'surface'} glow={isMe} contentStyle={styles.row}>
            <View style={[styles.rankBox, podiumColor ? { borderColor: podiumColor } : null, isMe && styles.rankBoxMe]}>
              {Icon && podiumColor ? (
                <Icon size={16} color={podiumColor} />
              ) : (
                <Text numeric style={[styles.rank, isMe && styles.rankMe]}>
                  #{item.rank}
                </Text>
              )}
            </View>
            <RankAvatar entry={item} border={borderOf(item.playerNumber)} size={40} />
            <View style={styles.flex}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, styles.shrink]} numberOfLines={1}>
                  {item.displayName}
                  {isMe ? (isAr ? ' (إنت)' : ' (you)') : ''}
                </Text>
                <AccountMark playerNumber={item.playerNumber} />
              </View>
              <Text numeric style={styles.meta}>
                {formatPlayerNumber(item.playerNumber)} · {isAr ? `مستوى ${item.level}` : `Level ${item.level}`}
              </Text>
            </View>
            <View style={styles.xpPill}>
              <Text numeric style={styles.xp}>
                {item.xp.toLocaleString('en-US')} XP
              </Text>
            </View>
          </GradientCard>
        </Pressable>
      </Animated.View>
    );
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <FlatList
          data={listData}
          keyExtractor={(e) => String(e.playerNumber)}
          renderItem={renderItem}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          refreshControl={<RefreshControl refreshing={board.isRefetching} onRefresh={() => void board.refetch()} tintColor={colors.goldHighlight} />}
          ListHeaderComponent={
            <View style={styles.header}>
              <BackHeader
                title={isAr ? 'ترتيب اللاعبين' : 'Leaderboard'}
                subtitle={isAr ? 'أعلى 50 لاعب في الـ XP على MOBA PRO' : 'Top 50 players by XP on MOBA PRO'}
              />

              {mine ? (
                <GradientCard variant="highlight" glow contentStyle={styles.mine}>
                  <LinearGradient colors={gradients.gold} style={styles.mineIcon}>
                    <Trophy size={16} color={colors.background} />
                  </LinearGradient>
                  <View style={styles.flex}>
                    <Text style={styles.mineLabel}>{isAr ? 'مركزك الحالي في الترتيب' : 'Your current standing'}</Text>
                    <Text numeric style={styles.mineText}>
                      {isAr ? `المركز #${mine}` : `Rank #${mine}`}
                    </Text>
                  </View>
                </GradientCard>
              ) : null}

              {showPodium ? (
                <Animated.View entering={FadeInDown.duration(280)}>
                  <GradientCard variant="highlight" contentStyle={styles.podiumCard}>
                    <View style={styles.podiumRow}>
                      {podium.map((entry) => {
                        const isFirst = entry.rank === 1;
                        const accent = PODIUM_COLORS[entry.rank - 1] ?? colors.goldHighlight;
                        return (
                          <Pressable
                            key={entry.playerNumber}
                            onPress={() => openPlayer(entry.playerNumber)}
                            accessibilityRole="link"
                            style={({ pressed }) => [styles.podiumCol, isFirst && styles.podiumFirst, pressed && styles.pressed]}
                          >
                            {isFirst ? <Crown size={20} color={colors.goldHighlight} style={styles.crown} /> : null}
                            <RankAvatar entry={entry} border={borderOf(entry.playerNumber)} size={isFirst ? 72 : 58} ring={[accent, `${accent}66`]} full />
                            <View style={[styles.podiumRankBadge, borderOf(entry.playerNumber) && styles.podiumRankClear, { backgroundColor: accent }]}>
                              <Text numeric style={styles.podiumRankText}>
                                #{entry.rank}
                              </Text>
                            </View>
                            <View style={styles.nameRow}>
                              <Text style={[styles.podiumName, styles.shrink]} numberOfLines={1}>
                                {entry.displayName}
                              </Text>
                              <AccountMark playerNumber={entry.playerNumber} size={14} />
                            </View>
                            <Text numeric style={[styles.podiumXp, { color: accent }]}>
                              {entry.xp.toLocaleString('en-US')} XP
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </GradientCard>
                </Animated.View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            showPodium ? undefined : board.isPending ? (
              <SkeletonList count={8} />
            ) : board.isError ? (
              <ErrorState onRetry={() => void board.refetch()} />
            ) : (
              <EmptyState
                icon="trophy-outline"
                title={isAr ? 'الترتيب لسه فاضي' : 'No rankings yet'}
                message={isAr ? 'كمّل مهام واكسب XP عشان تظهر هنا.' : 'Complete missions and earn XP to appear here.'}
              />
            )
          }
        />
      </SafeAreaView>
    </GradientBackground>
  );
}

/** The photo in the border the player wears. The border needs room round it, so the photo gets a little smaller. */
function RankAvatar({ entry, border, size, ring, full }: { entry: LeaderboardEntry; border: CosmeticItem | null; size: number; ring?: readonly [string, string]; full?: boolean }) {
  if (!border) return <PlayerAvatar name={entry.displayName} path={entry.avatarPath} size={size} ring={ring} />;
  return <AvatarWithBorder name={entry.displayName} path={entry.avatarPath} size={size * 0.78} border={border} intensity={full ? 'full' : 'compact'} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pressed: { opacity: 0.85 },
  flex: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  shrink: { flexShrink: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.md },
  gap: { height: spacing.sm },
  mine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  mineIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  mineLabel: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  mineText: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  podiumCard: { paddingVertical: spacing.lg, paddingHorizontal: spacing.sm },
  podiumRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: spacing.xs },
  podiumCol: { flex: 1, alignItems: 'center', gap: 4 },
  podiumFirst: { marginBottom: spacing.md },
  crown: { marginBottom: 2 },
  podiumAvatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  podiumAvatarFirst: { width: 52, height: 52, borderRadius: 26 },
  podiumInitials: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black },
  podiumInitialsFirst: { color: colors.background, fontSize: fontSize.lg },
  podiumRankBadge: { marginTop: -12, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, ...shadow.card },
  // A border may have a name along its bottom, so the number stays below it.
  podiumRankClear: { marginTop: 0 },
  podiumRankText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black },
  podiumName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, marginTop: 2, textAlign: 'center' },
  podiumXp: { fontSize: fontSize.xs, fontWeight: fontWeight.black },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rankBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBoxMe: { borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  rank: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  rankMe: { color: colors.goldHighlight },
  name: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  meta: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  xpPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: colors.glowBorder,
  },
  xp: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.black },
});
