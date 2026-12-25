import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { groupStageMatches, standingsByGroup, type TournamentMatchItem, type TournamentParticipant } from '@/domain/tournaments/rules';
import { fetchGroupStandings } from '@/services/tournaments/tournamentService';
import { colors, fontSize, radius, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

/** Group standings tables (# · Team · W · L · Pts) and each group's matches. */
export function GroupStage({ tournamentId, matches, participants, advance, isAr, myRegId }: {
  tournamentId: string;
  matches: TournamentMatchItem[];
  participants: TournamentParticipant[];
  advance: number;
  isAr: boolean;
  myRegId: string | null;
}) {
  const standings = useQuery({ queryKey: ['tournaments', 'standings', tournamentId], queryFn: () => fetchGroupStandings(tournamentId), refetchInterval: 60_000 });
  const byId = new Map(participants.map((p) => [p.registrationId, p]));
  const groups = standingsByGroup(standings.data ?? []);
  const gm = groupStageMatches(matches);

  if (standings.isPending) return <Text style={styles.muted}>{isAr ? 'بنحمّل الترتيب…' : 'Loading standings…'}</Text>;
  if (standings.isError && !standings.data) return <ErrorState onRetry={() => void standings.refetch()} />;
  if (!groups.length) return <Text style={styles.muted}>{isAr ? 'المجموعات هتظهر بعد ما الأدمن يقفل التسجيل ويعمل القرعة.' : 'Groups appear once the admin closes registration and draws them.'}</Text>;

  return (
    <View style={styles.stack}>
      <Text style={styles.title}>
        {isAr ? 'ترتيب المجموعات' : 'Group standings'} <Text style={styles.titleEn}>• GROUP STANDINGS</Text>
      </Text>
      <Text style={styles.muted}>{isAr ? `المكسب بنقطة • أول ${advance} من كل مجموعة يتأهلوا` : `Win = 1 point • top ${advance} of each group advance`}</Text>
      {groups.map((g) => (
        <View key={g.group} style={styles.table}>
          <Text style={styles.groupName}>{isAr ? `المجموعة ${g.group}` : `Group ${g.group}`}</Text>
          <View style={[styles.row, styles.head]}>
            <Text style={[styles.cRank, styles.hText]}>#</Text>
            <Text style={[styles.cTeam, styles.hText]}>{isAr ? 'الفريق' : 'Team'}</Text>
            <Text style={[styles.cNum, styles.hText]}>{isAr ? 'فوز' : 'W'}</Text>
            <Text style={[styles.cNum, styles.hText]}>{isAr ? 'خسارة' : 'L'}</Text>
            <Text style={[styles.cNum, styles.hText]}>{isAr ? 'نقاط' : 'Pts'}</Text>
          </View>
          {g.rows.map((r) => {
            const qualifies = r.rank <= advance;
            const mine = r.registrationId === myRegId;
            return (
              <View key={r.registrationId} style={[styles.row, qualifies && styles.qualRow, mine && styles.mineRow]}>
                <Text numeric style={[styles.cRank, qualifies && styles.gold]}>{r.rank}</Text>
                <Text style={styles.cTeam} numberOfLines={1}>
                  {byId.get(r.registrationId)?.label ?? r.label}
                </Text>
                <Text numeric style={styles.cNum}>{r.wins}</Text>
                <Text numeric style={styles.cNum}>{r.losses}</Text>
                <Text numeric style={[styles.cNum, styles.points]}>{r.points}</Text>
              </View>
            );
          })}
          {gm
            .filter((m) => m.groupLabel === g.group)
            .sort((a, b) => a.round - b.round || a.position - b.position)
            .map((m) => {
              const a = m.participantA ? byId.get(m.participantA)?.label : '—';
              const b = m.participantB ? byId.get(m.participantB)?.label : '—';
              const done = m.status === 'completed';
              return (
                <View key={m.id} style={styles.match}>
                  <Text style={[styles.mTeam, done && m.winnerId === m.participantA && styles.win]} numberOfLines={1}>{a}</Text>
                  <Text numeric style={styles.mScore}>{done ? `${m.scoreA ?? 0} - ${m.scoreB ?? 0}` : m.scheduledAt ? new Date(m.scheduledAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'VS'}</Text>
                  <Text style={[styles.mTeam, styles.right, done && m.winnerId === m.participantB && styles.win]} numberOfLines={1}>{b}</Text>
                </View>
              );
            })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.md, fontFamily: fontFamilyFor('cairo', '800'), textAlign: 'left' },
  titleEn: { color: colors.textSecondary, fontSize: 11, fontFamily: fontFamilyFor('rajdhani', '700') },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  table: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden', paddingBottom: spacing.xs },
  groupName: { color: tactical.goldBright, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '800'), padding: spacing.sm, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  head: { backgroundColor: colors.surfaceAlt },
  hText: { color: colors.textMuted, fontSize: 11 },
  qualRow: { borderStartWidth: 3, borderStartColor: tactical.goldBright },
  mineRow: { backgroundColor: colors.goldMuted },
  cRank: { width: 24, color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  cTeam: { flex: 1, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  cNum: { width: 44, color: colors.text, fontSize: fontSize.sm, textAlign: 'center' },
  points: { color: tactical.goldBright, fontFamily: fontFamilyFor('rajdhani', '700') },
  gold: { color: tactical.goldBright },
  match: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border, direction: 'ltr' },
  mTeam: { flex: 1, color: colors.textSecondary, fontSize: 12 },
  right: { textAlign: 'right' },
  mScore: { color: colors.text, fontSize: 12, minWidth: 70, textAlign: 'center' },
  win: { color: colors.success, fontWeight: '700' },
});
