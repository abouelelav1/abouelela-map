import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RetriTrainer } from '@/features/academy/RetriTrainer';
import { ac, acRadius } from '@/features/academy/theme';
import { Trainer } from '@/features/academy/Trainer';
import { TrainingBoard } from '@/features/academy/TrainingBoard';
import { AcButton, AcScreen, AcText } from '@/features/academy/ui';

const GAMES = [
  { id: 'retri', label: 'خطف بالريتري' },
  { id: 'lasthit', label: 'الضربة الأخيرة' },
] as const;

/** Two games: stealing Turtle and Lord with Retribution (levels), and last-hitting minions (leaderboard). */
export default function TrainScreen() {
  const [game, setGame] = useState<(typeof GAMES)[number]['id']>('retri');
  return (
    <AcScreen
      title="التدريب"
      intro={game === 'retri' ? '10 مراحل: اخطف التيرتل واللورد قبل الخصم، بالريتري والمهارة.' : 'اضرب الجندي في اللحظة الصح وخد ذهبه. كل ضربة صح ورا التانية بتزوّد المكافأة.'}
    >
      <View style={styles.tabs} accessibilityRole="tablist">
        {GAMES.map((g) => (
          <Pressable key={g.id} onPress={() => setGame(g.id)} accessibilityRole="tab" accessibilityState={{ selected: g.id === game }} style={[styles.tab, g.id === game && styles.on]}>
            <AcText face="bold" color={g.id === game ? ac.text : ac.muted}>{g.label}</AcText>
          </Pressable>
        ))}
      </View>
      {game === 'retri' ? (
        <RetriTrainer />
      ) : (
        <>
          <Trainer />
          <View style={{ gap: 10 }}>
            <AcText face="display" size={28} header>ترتيب آخر 7 أيام</AcText>
            <TrainingBoard />
            <AcText color={ac.muted}>لو ضربت بدري هتنقّص دم الجندي من غير ما تاخد ذهب.</AcText>
            <AcButton label="شرح الضربة الأخيرة" tone="line" onPress={() => router.push('/academy/learn/last-hit' as Href)} />
          </View>
        </>
      )}
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: acRadius, borderWidth: 1, borderColor: ac.line, backgroundColor: ac.panel },
  on: { backgroundColor: ac.purple, borderColor: ac.purpleLight },
});
