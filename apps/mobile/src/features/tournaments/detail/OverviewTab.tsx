import { Award, Swords, Trophy, Users } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { todaysMatches, type TournamentDetail } from '@/domain/tournaments/rules';
import { MyMatchPanel } from '@/features/tournaments/MyMatchPanel';
import { colors } from '@/theme';
import { RewardsCard } from './RewardsCard';
import { RegistrationGate } from './RegistrationGate';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** Today’s matches, the player’s own match, tournament summary and rules. */
export function OverviewTab({ c, detail }: { c: TournamentDetailController; detail: TournamentDetail }) {
  const { tournamentId, isAr, tx, userId, participantById, myRegId } = c;
  const t = detail.tournament;

  return (
    <>
      {myRegId ? (
        <MyMatchPanel
          tournamentId={tournamentId}
          userId={userId}
          isAr={isAr}
          tx={tx}
          opponentName={(rid) => (rid ? participantById.get(rid)?.label ?? null : null)}
        />
      ) : null}
      {todaysMatches(detail.matches, Date.now()).length ? (
        <GradientCard contentStyle={styles.block}>
          <Text style={styles.todayTitle}>{isAr ? 'ماتشات اليوم • TODAY’S MATCHES' : 'Today’s matches'}</Text>
          {todaysMatches(detail.matches, Date.now()).map((m) => (
            <View key={m.id} style={styles.todayRow}>
              <Text style={styles.todayTeam} numberOfLines={1}>{m.participantA ? participantById.get(m.participantA)?.label ?? '—' : '—'}</Text>
              <Text numeric style={styles.todayMid}>
                {m.status === 'completed' ? `${m.scoreA ?? 0} - ${m.scoreB ?? 0}` : new Date(m.scheduledAt!).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}
              </Text>
              <Text style={[styles.todayTeam, { textAlign: 'right' }]} numberOfLines={1}>{m.participantB ? participantById.get(m.participantB)?.label ?? '—' : '—'}</Text>
            </View>
          ))}
        </GradientCard>
      ) : null}
      <GradientCard variant="highlight" contentStyle={styles.block}>
        {t.prizePool ? (
          <View style={styles.prizeBanner}>
            <Award size={18} color={colors.goldHighlight} />
            <Text style={styles.prizeText}>{isAr ? t.prizePool.ar : t.prizePool.en}</Text>
          </View>
        ) : null}

        {t.description ? (
          <Text style={styles.bodyText}>{isAr ? t.description.ar : t.description.en}</Text>
        ) : null}

        <View style={styles.statsRow}>
          <View style={styles.statChip}>
            <Users size={14} color={colors.primaryHover} />
            <Text numeric style={styles.statText}>
              {t.registeredCount}/{t.maxParticipants}
            </Text>
          </View>
          <View style={styles.statChip}>
            <Swords size={14} color={colors.goldHighlight} />
            <Text numeric style={styles.statText}>BO{t.bestOf}</Text>
          </View>
          <View style={styles.statChip}>
            <Trophy size={14} color={colors.success} />
            <Text numeric style={styles.statText}>
              {t.entryFeeEgp > 0 ? `${t.entryFeeEgp} EGP` : isAr ? 'مجاني' : 'Free'}
            </Text>
          </View>
        </View>

        {t.status === 'registration' ? <RegistrationGate c={c} detail={detail} /> : null}
      </GradientCard>

      <RewardsCard detail={detail} isAr={isAr} />

      {t.rules ? (
        <GradientCard contentStyle={styles.block}>
          <Text style={styles.sectionTitle}>{isAr ? 'القوانين' : 'Rules'}</Text>
          <Text style={styles.bodyText}>{isAr ? t.rules.ar : t.rules.en}</Text>
        </GradientCard>
      ) : null}
    </>
  );
}
