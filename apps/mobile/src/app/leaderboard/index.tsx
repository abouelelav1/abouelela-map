import { Crown, Medal, Trophy } from 'lucide-react-native';
import { router, type Href } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonList } from '@/components/ui/Skeleton';
import { formatPlayerNumber, myRank, type LeaderboardEntry } from '@/domain/progression/rules';
import { useMyPlayerCard, useXpLeaderboard } from '@/features/progression/hooks';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const PODIUM = [colors.goldHighlight, '#CBD5E1', '#D97706'];

export default function LeaderboardScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const board = useXpLeaderboard();
  const { playerNumber } = useMyPlayerCard();
  const mine = myRank(board.data ?? [], playerNumber);

  const renderItem = ({ item }: { item: LeaderboardEntry }) => {
    const isMe = item.playerNumber === playerNumber;
    const podium = item.rank <= 3 ? PODIUM[item.rank - 1] : null;
    const Icon = item.rank === 1 ? Crown : item.rank <= 3 ? Medal : null;
    return (
      <Pressable
        onPress={() => router.push(`/player/${item.playerNumber}` as Href)}
        accessibilityRole="link"
        accessibilityLabel={`${item.displayName} ${formatPlayerNumber(item.playerNumber)}`}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <GradientCard variant={isMe ? 'highlight' : 'surface'} contentStyle={styles.row}>
          <View style={[styles.rankBox, podium ? { borderColor: podium } : null]}>
            {Icon && podium ? <Icon size={16} color={podium} /> : <Text numeric style={styles.rank}>{item.rank}</Text>}
          </View>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {item.displayName}
              {isMe ? (isAr ? ' (إنت)' : ' (you)') : ''}
            </Text>
            <Text numeric style={styles.meta}>
              {formatPlayerNumber(item.playerNumber)} · {isAr ? `مستوى ${item.level}` : `Level ${item.level}`}
            </Text>
          </View>
          <Text numeric style={styles.xp}>
            {item.xp.toLocaleString('en-US')} XP
          </Text>
        </GradientCard>
      </Pressable>
    );
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <FlatList
          data={board.data ?? []}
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
                <GradientCard variant="highlight" contentStyle={styles.mine}>
                  <Trophy size={18} color={colors.goldHighlight} />
                  <Text style={styles.mineText}>{isAr ? `ترتيبك: #${mine}` : `Your rank: #${mine}`}</Text>
                </GradientCard>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            board.isPending ? (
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  pressed: { opacity: 0.85 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.md },
  gap: { height: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rankBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rank: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  name: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  meta: { color: colors.textSecondary, fontSize: fontSize.xs },
  xp: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.black },
  mine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  mineText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
});
