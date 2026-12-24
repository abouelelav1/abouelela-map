import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTrainingBoard } from './hooks';
import { ac, acRadius } from './theme';
import { AcButton, AcText } from './ui';

/** Best rounds of the last 7 days. */
export function TrainingBoard({ limit = 10 }: { limit?: number }) {
  const board = useTrainingBoard();
  if (board.isError && !board.data) {
    return (
      <View style={styles.gap}>
        <AcText color={ac.muted}>مقدرناش نحمّل الترتيب.</AcText>
        <AcButton label="حاول تاني" tone="line" onPress={() => void board.refetch()} />
      </View>
    );
  }
  if (!board.data) return <AcText color={ac.muted}>بنحمّل الترتيب…</AcText>;
  if (!board.data.length) return <AcText color={ac.muted}>لسه محدش لعب الأسبوع ده. خليك أول واحد.</AcText>;
  return (
    <View style={styles.panel}>
      {board.data.slice(0, limit).map((r, i) => (
        <Pressable key={r.playerNumber} onPress={() => router.push(`/player/${r.playerNumber}` as Href)} accessibilityRole="button" style={[styles.row, i > 0 && styles.line]}>
          <AcText face="display" size={20} color={ac.moss} style={styles.rank}>{String(r.rank)}</AcText>
          <AcText face="semibold" style={styles.flex}>{r.name}</AcText>
          <AcText face="display" size={20}>{String(r.gold)}</AcText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  panel: { borderWidth: 1, borderColor: ac.line, borderRadius: acRadius, backgroundColor: ac.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 48 },
  line: { borderTopWidth: 1, borderTopColor: ac.line },
  rank: { width: 32 },
  flex: { flex: 1 },
});
