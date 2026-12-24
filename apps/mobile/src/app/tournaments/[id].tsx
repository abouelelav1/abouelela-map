import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { GroupStage } from '@/features/tournaments/GroupStage';
import { colors } from '@/theme';
import { tournamentStatusLabel } from '@/domain/tournaments/rules';
import { BracketTab } from '@/features/tournaments/detail/BracketTab';
import { DetailTabs } from '@/features/tournaments/detail/DetailTabs';
import { MatchResultModal } from '@/features/tournaments/detail/MatchResultModal';
import { MyGroupMatches } from '@/features/tournaments/detail/MyGroupMatches';
import { OverviewTab } from '@/features/tournaments/detail/OverviewTab';
import { PlayersTab } from '@/features/tournaments/detail/PlayersTab';
import { ScheduleTab } from '@/features/tournaments/detail/ScheduleTab';
import { styles } from '@/features/tournaments/detail/styles';
import { useTournamentDetail } from '@/features/tournaments/detail/useTournamentDetail';

export default function TournamentDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const tournamentId = typeof id === 'string' ? id : '';
  const c = useTournamentDetail(tournamentId);
  const { detail, detailQuery, isAr, myRegId, tab } = c;
  const t = detail?.tournament;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={detailQuery.isRefetching}
              onRefresh={() => void detailQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={t ? (isAr ? t.title.ar : t.title.en) : isAr ? 'تفاصيل البطولة' : 'Tournament'}
            subtitle={t ? `${t.teamSize === 5 ? '5v5' : '1v1'} • BO${t.bestOf} • ${tournamentStatusLabel(t.status, isAr)}` : undefined}
          />

          {detailQuery.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : detailQuery.isError && !detail ? (
            <ErrorState onRetry={() => void detailQuery.refetch()} />
          ) : !detail || !t ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.muted}>{isAr ? 'البطولة غير موجودة أو تم حذفها.' : 'Tournament not found.'}</Text>
            </GradientCard>
          ) : (
            <>
              <DetailTabs c={c} detail={detail} />
              {tab === 'overview' ? <OverviewTab c={c} detail={detail} /> : null}
              {tab === 'groups' ? (
                <>
                  <MyGroupMatches c={c} />
                  <GroupStage
                    tournamentId={tournamentId}
                    matches={detail.matches}
                    participants={detail.participants}
                    advance={detail.tournament.advancePerGroup ?? 2}
                    isAr={isAr}
                    myRegId={myRegId}
                  />
                </>
              ) : null}
              {tab === 'bracket' ? <BracketTab c={c} /> : null}
              {tab === 'schedule' ? <ScheduleTab c={c} detail={detail} /> : null}
              {tab === 'players' ? <PlayersTab c={c} detail={detail} /> : null}
            </>
          )}
        </ScrollView>

        <MatchResultModal c={c} />
      </SafeAreaView>
    </GradientBackground>
  );
}
