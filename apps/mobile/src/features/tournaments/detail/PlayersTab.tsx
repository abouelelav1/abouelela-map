import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import type { TournamentDetail } from '@/domain/tournaments/rules';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** Registered players or teams. */
export function PlayersTab({ c, detail }: { c: TournamentDetailController; detail: TournamentDetail }) {
  const { isAr } = c;

  return (
    <>
      {detail.participants.length === 0 ? (
        <GradientCard contentStyle={styles.centerBox}>
          <Text style={styles.muted}>{isAr ? 'لسه محدش سجّل.' : 'Nobody has registered yet.'}</Text>
        </GradientCard>
      ) : null}
      {detail.participants.length > 0 ? (
        <GradientCard contentStyle={styles.block}>
          <Text style={styles.sectionTitle}>
            {isAr ? `المشاركون المسجلون (${detail.participants.length})` : `Registered (${detail.participants.length})`}
          </Text>
          <View style={styles.chipsRow}>
            {detail.participants.map((p, idx) => (
              <View key={p.registrationId} style={styles.playerPill}>
                <Text numeric style={styles.seedNum}>#{p.seed ?? idx + 1}</Text>
                <Text style={styles.playerName}>{p.label}</Text>
              </View>
            ))}
          </View>
        </GradientCard>
      ) : null}
    </>
  );
}
