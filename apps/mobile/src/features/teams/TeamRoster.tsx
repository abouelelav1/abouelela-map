import { Crown, UserMinus, Users } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors } from '@/theme';
import { detailStyles as styles } from './styles';
import type { TeamDetailController } from './useTeamDetail';

type LoadedTeam = NonNullable<TeamDetailController['team']>;

/** Members with the captain’s transfer / remove actions. */
export function TeamRoster({ c, team }: { c: TeamDetailController; team: LoadedTeam }) {
  const { isAr, userId, busy, isCaptain, handleRemove, handleTransfer } = c;

  return (
    <>
      <View style={styles.sectionHead}>
        <Users size={16} color={colors.goldHighlight} />
        <Text style={styles.sectionTitle}>
          {isAr ? `تشكيلة الفريق (${team.members.length})` : `Team Roster (${team.members.length})`}
        </Text>
      </View>

      <GradientCard contentStyle={styles.rosterCard}>
        {team.members.map((m, idx) => (
          <View key={m.userId} style={[styles.memberRow, idx > 0 && styles.memberDivider]}>
            <View style={styles.flex}>
              <View style={styles.nameRow}>
                {m.memberRole === 'captain' ? <Crown size={14} color={colors.goldHighlight} /> : null}
                <Text style={styles.memberName}>{m.displayName}</Text>
              </View>
              <Text style={m.isVerified ? styles.verifiedTag : styles.unverifiedTag}>
                {m.isVerified
                  ? isAr ? 'موثق موسمياً ✓' : 'Seasonally Verified ✓'
                  : isAr ? 'غير موثق' : 'Unverified'}
              </Text>
            </View>

            {isCaptain && m.userId !== userId ? (
              <View style={styles.memberActions}>
                <Pressable
                  onPress={() => handleTransfer(m.userId, m.displayName)}
                  disabled={busy}
                  style={styles.smallBtn}
                >
                  <Crown size={14} color={colors.goldHighlight} />
                </Pressable>
                <Pressable
                  onPress={() => handleRemove(m.userId, m.displayName)}
                  disabled={busy}
                  style={[styles.smallBtn, styles.dangerBtn]}
                >
                  <UserMinus size={14} color={colors.danger} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
      </GradientCard>
    </>
  );
}
