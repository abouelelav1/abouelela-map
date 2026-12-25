import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { scheduleMatches, tournamentTimeline, type TournamentDetail } from '@/domain/tournaments/rules';
import { HistoryList } from '@/features/tournaments/history/HistoryList';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** Key dates and the match schedule. */
export function ScheduleTab({ c, detail }: { c: TournamentDetailController; detail: TournamentDetail }) {
  const { isAr, participantById } = c;
  const t = detail.tournament;

  return (
    <>
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.sectionTitle}>{isAr ? 'مواعيد البطولة' : 'Key dates'}</Text>
        {tournamentTimeline(t, Date.now()).map((step) => (
          <View key={step.key} style={styles.timelineRow}>
            <View style={[styles.timelineDot, step.done && styles.timelineDotDone]} />
            <Text style={[styles.timelineLabel, step.done && styles.timelineDone]}>
              {{ opens: isAr ? 'فتح التسجيل' : 'Registration opens', closes: isAr ? 'قفل التسجيل' : 'Registration closes', starts: isAr ? 'بداية البطولة' : 'Tournament starts' }[step.key]}
            </Text>
            <Text numeric style={styles.timelineDate}>
              {new Date(step.at).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        ))}
      </GradientCard>
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.sectionTitle}>{isAr ? 'جدول الماتشات' : 'Match schedule'}</Text>
        {scheduleMatches(detail.matches).length === 0 ? (
          <Text style={styles.muted}>{isAr ? 'الجدول هيظهر بعد ما الأدمن يعمل المواجهات.' : 'The schedule appears once the bracket is generated.'}</Text>
        ) : (
          scheduleMatches(detail.matches).map((m) => {
            const name = (rid: string | null) => detail.participants.find((p) => p.registrationId === rid)?.label ?? (isAr ? 'لسه' : 'TBD');
            return (
              <View key={m.id} style={styles.scheduleRow}>
                <Text numeric style={styles.scheduleRound}>R{m.round}</Text>
                <Text style={styles.scheduleTeams} numberOfLines={1}>
                  {name(m.participantA)} vs {name(m.participantB)}
                </Text>
                <Text numeric style={styles.scheduleTime}>
                  {m.scheduledAt
                    ? new Date(m.scheduledAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                    : m.status === 'completed'
                      ? `${m.scoreA ?? 0}-${m.scoreB ?? 0}`
                      : isAr
                        ? 'بدون معاد'
                        : 'No time set'}
                </Text>
              </View>
            );
          })
        )}
      </GradientCard>
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.sectionTitle}>{isAr ? 'سجل البطولة' : 'Tournament history'}</Text>
        <HistoryList tournamentId={t.id} matches={detail.matches} participantById={participantById} isAr={isAr} />
      </GradientCard>
    </>
  );
}
