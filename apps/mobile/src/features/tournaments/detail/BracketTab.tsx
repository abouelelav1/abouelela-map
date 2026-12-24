import { ShieldCheck, Swords } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { roundLabel } from '@/domain/tournaments/rules';
import { colors } from '@/theme';
import { MatchCard } from './MatchCard';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** Knockout rounds. */
export function BracketTab({ c }: { c: TournamentDetailController }) {
  const { isAr, rounds } = c;

  return (
    <>
      <View style={styles.sectionHead}>
        <Swords size={18} color={colors.goldHighlight} />
        <Text style={styles.sectionTitle}>{isAr ? 'جدول المواجهات (Bracket)' : 'Tournament Bracket'}</Text>
      </View>

      {rounds.length === 0 ? (
        <GradientCard contentStyle={styles.centerBox}>
          <ShieldCheck size={28} color={colors.textSecondary} />
          <Text style={styles.muted}>
            {isAr
              ? 'سيظهر جدول المواجهات فور إغلاق التسجيل وتوليد الـ Bracket من الإدارة.'
              : 'The bracket will appear once registration closes and matches are seeded.'}
          </Text>
        </GradientCard>
      ) : (
        rounds.map((group) => (
          <View key={group.round} style={styles.roundSection}>
            <Text style={styles.roundTitle}>{roundLabel(group.round, rounds.length, isAr)}</Text>
            {group.matches.map((m) => (
              <MatchCard key={m.id} c={c} match={m} />
            ))}
          </View>
        ))
      )}
    </>
  );
}
