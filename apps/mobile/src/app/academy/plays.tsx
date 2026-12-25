import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PLAYS, UNITS } from '@/domain/academy/plays';
import { PlayMap } from '@/features/academy/PlayMap';
import { ac, acRadius } from '@/features/academy/theme';
import { AcScreen, AcText } from '@/features/academy/ui';
import { RoleIcon } from '@/components/ui/RoleIcon';
import { analytics } from '@/services/analytics';

/** Animated plays: who goes where, step by step. */
export default function PlaysScreen() {
  const [id, setId] = useState(PLAYS[0]!.id);
  const play = PLAYS.find((p) => p.id === id) ?? PLAYS[0]!;
  return (
    <AcScreen title="خطط متحركة" intro="اختار خطة وشوف كل لاعب بيتحرك فين وليه. الأزرق فريقك والأحمر الخصم.">
      <View style={styles.wrap}>
        {PLAYS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => {
              setId(p.id);
              analytics.track({ name: 'map_play_opened', play: p.id });
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: p.id === id }}
            style={[styles.chip, p.id === id && styles.chipOn]}
          >
            <AcText face="semibold" color={p.id === id ? ac.bg : ac.text}>{p.title}</AcText>
          </Pressable>
        ))}
      </View>
      <View style={{ gap: 10 }}>
        <AcText>{play.summary}</AcText>
        <PlayMap key={play.id} play={play} />
      </View>
      <View style={styles.wrap}>
        {(['tank', 'fighter', 'mage', 'jungler', 'marksman'] as const).map((u) => (
          <View key={u} style={styles.key}>
            <View style={styles.dot}><RoleIcon role={UNITS[u].role} size={16} color={ac.text} /></View>
            <AcText size={14}>{UNITS[u].name}</AcText>
          </View>
        ))}
      </View>
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: acRadius, borderWidth: 1, borderColor: ac.line, backgroundColor: ac.panel },
  chipOn: { backgroundColor: ac.gold, borderColor: ac.gold },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6, marginEnd: 6 },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: ac.blue, alignItems: 'center', justifyContent: 'center' },
});
