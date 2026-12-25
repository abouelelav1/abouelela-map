import { useQuery } from '@tanstack/react-query';
import { ImageIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { historyActorLabel, historyLine } from '@/domain/tournaments/history';
import type { TournamentMatchItem, TournamentParticipant } from '@/domain/tournaments/rules';
import { fetchTournamentHistory } from '@/services/tournaments/tournamentService';
import { colors, fontSize, fontWeight, spacing } from '@/theme';
import { EvidenceViewer } from './EvidenceViewer';

interface HistoryListProps {
  tournamentId: string;
  /** One match, or the whole tournament when omitted. */
  matchId?: string;
  matches: readonly TournamentMatchItem[];
  participantById: ReadonlyMap<string, TournamentParticipant>;
  isAr: boolean;
}

/** Timeline of who did what and when, newest first. */
export function HistoryList({ tournamentId, matchId, matches, participantById, isAr }: HistoryListProps) {
  const [evidence, setEvidence] = useState<string | null>(null);
  // Under the detail key, so every action that refreshes the tournament refreshes its history too.
  const query = useQuery({
    queryKey: ['tournaments', 'detail', tournamentId, 'history', matchId ?? 'all'],
    queryFn: () => fetchTournamentHistory(tournamentId, matchId ?? null),
  });
  const when = (iso: string) => new Date(iso).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const label = (id: string | null | undefined) => (id ? participantById.get(id)?.label ?? null : null);

  if (query.isPending) return <ActivityIndicator color={colors.goldHighlight} />;
  if (query.isError && !query.data) {
    return (
      <Pressable onPress={() => void query.refetch()} accessibilityRole="button">
        <Text style={styles.muted}>{isAr ? 'السجل ماتحمّلش. اضغط عشان تجرّب تاني.' : 'Could not load the history. Tap to try again.'}</Text>
      </Pressable>
    );
  }
  if (!query.data.length) return <Text style={styles.muted}>{isAr ? 'لسه مفيش أحداث متسجلة.' : 'Nothing recorded yet.'}</Text>;

  return (
    <View style={styles.list}>
      {query.data.map((e) => {
        const m = e.matchId ? matches.find((x) => x.id === e.matchId) : undefined;
        const a = label(m?.participantA);
        const b = label(m?.participantB);
        const details = [e.disputeReason, e.note].filter(Boolean).join(' — ');
        return (
          <View key={e.id} style={styles.row}>
            <View style={styles.dot} />
            <View style={styles.body}>
              <Text style={styles.line}>
                {/* A Latin name must not flip an Arabic line to left-to-right. */}
                {isAr ? '\u200F' : ''}
                <Text style={styles.actor}>{historyActorLabel(e, { a, b, player: label(e.registrationId) }, isAr)}</Text>
                {'  '}
                {historyLine(e, isAr, when)}
              </Text>
              {!matchId && m ? (
                <Text style={styles.muted} numberOfLines={1}>
                  {a ?? '—'} vs {b ?? '—'}
                </Text>
              ) : null}
              {details ? <Text style={styles.details}>{details}</Text> : null}
              <Text style={styles.time}>
                {when(e.at)}
                {e.backfilled ? (isAr ? ' · متسجل من بيانات قديمة' : ' · rebuilt from older data') : ''}
              </Text>
              {e.evidencePath ? (
                <Pressable onPress={() => setEvidence(e.evidencePath)} style={styles.proof} hitSlop={6} accessibilityRole="button">
                  <ImageIcon size={14} color={colors.goldHighlight} />
                  <Text style={styles.proofText}>{isAr ? 'شوف الصورة' : 'View screenshot'}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
      <EvidenceViewer path={evidence} isAr={isAr} onClose={() => setEvidence(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: colors.primaryHover },
  body: { flex: 1, gap: 2 },
  line: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  actor: { color: colors.goldHighlight, fontWeight: fontWeight.bold },
  details: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  time: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'left' },
  proof: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingVertical: 4 },
  proofText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
});
