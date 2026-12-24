import { useLocalSearchParams } from 'expo-router';
import { LogOut, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors } from '@/theme';
import { ReportButton } from '@/features/moderation/ReportButton';
import { TeamReadinessCard } from '@/features/teams/TeamReadinessCard';
import { TeamRoster } from '@/features/teams/TeamRoster';
import { detailStyles as styles } from '@/features/teams/styles';
import { useTeamDetail } from '@/features/teams/useTeamDetail';

export default function TeamDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const c = useTeamDetail(typeof id === 'string' ? id : '');
  const { isAr, busy, query, team, isCaptain, isMember, handleLeave, handleDisband } = c;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={team ? `[${team.tag}] ${team.name}` : isAr ? 'تفاصيل الفريق' : 'Team'}
            subtitle={team ? `${team.members.length} / ${team.maxMembers} ${isAr ? 'أعضاء' : 'Members'}` : undefined}
          />

          {query.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : query.isError && !team ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : !team ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.muted}>{isAr ? 'الفريق غير موجود أو تم حله.' : 'Team not found.'}</Text>
            </GradientCard>
          ) : (
            <>
              <TeamReadinessCard c={c} team={team} />
              <TeamRoster c={c} team={team} />

              {/* Leave / Disband */}
              {isCaptain ? (
                <Pressable onPress={handleDisband} disabled={busy} style={styles.dangerAction}>
                  <Trash2 size={16} color={colors.danger} />
                  <Text style={styles.dangerActionText}>{isAr ? 'حل الفريق نهائياً' : 'Disband Team'}</Text>
                </Pressable>
              ) : isMember ? (
                <Pressable onPress={handleLeave} disabled={busy} style={styles.dangerAction}>
                  <LogOut size={16} color={colors.danger} />
                  <Text style={styles.dangerActionText}>{isAr ? 'مغادرة الفريق' : 'Leave Team'}</Text>
                </Pressable>
              ) : (
                <ReportButton target={{ type: 'team', id: team.id }} title={team.name} />
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}
