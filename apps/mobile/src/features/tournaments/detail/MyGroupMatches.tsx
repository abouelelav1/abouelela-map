import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { getCaptainSide } from '@/domain/tournaments/rules';
import { MatchCard } from './MatchCard';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** The captain's own group matches with report / confirm / dispute, above the standings tables. */
export function MyGroupMatches({ c }: { c: TournamentDetailController }) {
  const { detail, isAr, myRegId } = c;
  const mine = (detail?.matches ?? []).filter((m) => m.stage === 'group' && getCaptainSide(m, myRegId));
  if (!mine.length) return null;
  return (
    <View style={styles.roundSection}>
      <Text style={styles.roundTitle}>{isAr ? 'ماتشاتي في المجموعة' : 'My group matches'}</Text>
      {mine.map((m) => (
        <MatchCard key={m.id} c={c} match={m} />
      ))}
    </View>
  );
}
