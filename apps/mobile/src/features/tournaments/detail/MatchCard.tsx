import { AlertTriangle, CheckCircle2 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { getCaptainSide, matchStatusLabel, type TournamentMatchItem } from '@/domain/tournaments/rules';
import { colors } from '@/theme';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** One bracket match with the captain’s report / confirm / dispute actions. */
export function MatchCard({ c, match: m }: { c: TournamentDetailController; match: TournamentMatchItem }) {
  const { isAr, busy, participantById, openReportModal, openDisputeModal, handleConfirmMatch, myRegId } = c;
  const labelA = m.participantA ? (participantById.get(m.participantA)?.label ?? 'Player A') : 'TBD';
  const labelB = m.participantB ? (participantById.get(m.participantB)?.label ?? 'Player B') : 'TBD';
  const mySide = getCaptainSide(m, myRegId);
  const canReport = Boolean(mySide && m.status === 'ready');
  const canConfirmOrDispute = Boolean(
    mySide &&
      m.status === 'awaiting_confirmation' &&
      m.reportedByRegistration &&
      m.reportedByRegistration !== myRegId,
  );

  return (
    <GradientCard contentStyle={styles.matchCard}>
      <View style={styles.matchTop}>
        <Text numeric style={styles.matchNum}>
          #{m.position + 1}
        </Text>
        <View
          style={[
            styles.statusTag,
            m.status === 'disputed' && styles.tagDanger,
            m.status === 'completed' && styles.tagWin,
            m.status === 'awaiting_confirmation' && styles.tagGold,
          ]}
        >
          <Text style={styles.statusTagText}>{m.isBye ? 'BYE' : matchStatusLabel(m.status, isAr)}</Text>
        </View>
      </View>

      <View style={styles.teamLine}>
        <Text
          style={[styles.teamLabel, m.winnerId !== null && m.winnerId === m.participantA && styles.winnerText]}
          numberOfLines={1}
        >
          {labelA}
        </Text>
        <Text numeric style={styles.scoreNum}>{m.scoreA ?? '—'}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.teamLine}>
        <Text
          style={[styles.teamLabel, m.winnerId !== null && m.winnerId === m.participantB && styles.winnerText]}
          numberOfLines={1}
        >
          {labelB}
        </Text>
        <Text numeric style={styles.scoreNum}>{m.scoreB ?? '—'}</Text>
      </View>

      {canReport ? (
        <View style={styles.matchActions}>
          <GradientButton
            label={isAr ? 'تسليم النتيجة + صورة الإثبات' : 'Report Match Result'}
            onPress={() => openReportModal(m)}
          />
        </View>
      ) : null}

      {canConfirmOrDispute ? (
        <View style={styles.dualActions}>
          <Pressable
            onPress={() => void handleConfirmMatch(m.id)}
            disabled={busy}
            style={[styles.smallActionBtn, styles.confirmBtn]}
          >
            <CheckCircle2 size={14} color={colors.text} />
            <Text style={styles.smallActionText}>{isAr ? 'تأكيد النتيجة' : 'Confirm'}</Text>
          </Pressable>
          <Pressable
            onPress={() => openDisputeModal(m)}
            disabled={busy}
            style={[styles.smallActionBtn, styles.disputeBtn]}
          >
            <AlertTriangle size={14} color={colors.danger} />
            <Text style={[styles.smallActionText, { color: colors.danger }]}>
              {isAr ? 'اعتراض / نزاع' : 'Dispute'}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {m.status === 'disputed' ? (
        <Text style={styles.disputeNotice}>
          {isAr ? 'النزاع قيد المراجعة من طاقم تحكيم MOBA PRO.' : 'Dispute under review by MOBA PRO referees.'}
        </Text>
      ) : null}
    </GradientCard>
  );
}
