import { router, type Href } from 'expo-router';
import { ChevronRight, Crown, Users } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { colors } from '@/theme';
import { listStyles as styles } from './styles';
import type { MyTeamsController } from './useMyTeams';

type MyTeam = MyTeamsController['teams'][number];

/** One of the player's teams. */
export function TeamCard({ team, index, isAr }: { team: MyTeam; index: number; isAr: boolean }) {
  return (
    <Animated.View entering={FadeInDown.delay(index * 45).duration(240)}>
      <Pressable
        onPress={() => router.push(`/teams/${team.id}` as Href)}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <GradientCard contentStyle={styles.teamCard}>
          <View style={styles.teamTop}>
            <View style={styles.tagBox}>
              <Text style={styles.tagText}>{team.tag}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.teamName}>{team.name}</Text>
              <View style={styles.metaRow}>
                <Users size={13} color={colors.primaryHover} />
                <Text numeric style={styles.metaText}>
                  {team.memberCount} / {team.maxMembers}
                </Text>
                {team.myRole === 'captain' ? (
                  <View style={styles.captainPill}>
                    <Crown size={11} color={colors.goldHighlight} />
                    <Text style={styles.captainText}>{isAr ? 'كابتن' : 'Captain'}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </View>
          {team.description ? (
            <Text style={styles.descText} numberOfLines={2}>{team.description}</Text>
          ) : null}
        </GradientCard>
      </Pressable>
    </Animated.View>
  );
}
