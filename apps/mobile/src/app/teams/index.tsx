import { Users } from 'lucide-react-native';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors } from '@/theme';
import { TeamCard } from '@/features/teams/TeamCard';
import { TeamFormModal } from '@/features/teams/TeamFormModal';
import { TeamsHeroCard } from '@/features/teams/TeamsHeroCard';
import { listStyles as styles } from '@/features/teams/styles';
import { useMyTeams } from '@/features/teams/useMyTeams';

export default function TeamsListScreen() {
  const c = useMyTeams();
  const { isAr, userId, teamsQuery, teams } = c;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={teamsQuery.isRefetching}
              onRefresh={() => void teamsQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'الفرق التنافسية (5v5)' : 'Competitive Teams (5v5)'}
            subtitle={isAr ? 'كوّن فريقك وشارك في بطولات MOBA PRO الرسمية' : 'Build your squad & enter official 5v5 brackets'}
          />

          <TeamsHeroCard c={c} />

          {userId ? (
            teamsQuery.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : teamsQuery.isError && !teamsQuery.data ? (
              <ErrorState onRetry={() => void teamsQuery.refetch()} />
            ) : teams.length === 0 ? (
              <GradientCard contentStyle={styles.centerBox}>
                <Users size={32} color={colors.textSecondary} />
                <Text style={styles.emptyTitle}>{isAr ? 'لست منضماً لأي فريق بعد' : 'No teams yet'}</Text>
                <Text style={styles.muted}>
                  {isAr
                    ? 'أنشئ فريقك الخاص وشارك كود الدعوة مع أصدقائك، أو انضم لفريق موجود.'
                    : 'Create your own squad and share the invite code, or join an existing team.'}
                </Text>
              </GradientCard>
            ) : (
              teams.map((team, idx) => <TeamCard key={team.id} team={team} index={idx} isAr={isAr} />)
            )
          ) : null}
        </ScrollView>

        <TeamFormModal c={c} />
      </SafeAreaView>
    </GradientBackground>
  );
}
