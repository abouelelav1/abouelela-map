import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { LFG_ROLE_LABELS, LFG_ROLES, type LfgRank } from '@/domain/lfg/rules';
import { colors, roleColors } from '@/theme';
import { styles } from './styles';
import type { LfgController } from './useLfg';

const RANK_FILTER_CHIPS: readonly { value: 'all' | LfgRank; ar: string; en: string }[] = [
  { value: 'all', ar: 'كل الرتب', en: 'All Ranks' },
  { value: 'epic', ar: 'Epic+', en: 'Epic+' },
  { value: 'legend', ar: 'Legend+', en: 'Legend+' },
  { value: 'mythic', ar: 'Mythic+', en: 'Mythic+' },
  { value: 'mythical_glory', ar: 'Glory+', en: 'Glory+' },
];

/** Kind, role and rank filter chips. */
export function LfgFilters({ c }: { c: LfgController }) {
  const { isAr, tx, kindFilter, setKindFilter, roleFilter, setRoleFilter, minRankFilter, setMinRankFilter } = c;

  return (
    <>
      {/* Kind Filter */}
      <View style={styles.filterRow}>
        {(
          [
            { key: 'all', ar: 'الكل', en: 'All' },
            { key: 'player_looking_for_team', ar: 'لاعب يبحث عن فريق', en: 'Players LFT' },
            { key: 'team_looking_for_player', ar: 'فريق يبحث عن لاعب', en: 'Teams LFP' },
          ] as const
        ).map((item) => {
          const active = kindFilter === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => setKindFilter(item.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {isAr ? item.ar : item.en}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Role Filter Strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hStrip}>
        <Pressable
          onPress={() => setRoleFilter('all')}
          style={[styles.chip, roleFilter === 'all' && styles.chipActive]}
        >
          <Text style={[styles.chipText, roleFilter === 'all' && styles.chipTextActive]}>
            {isAr ? 'كل الرولات' : 'All Roles'}
          </Text>
        </Pressable>
        {LFG_ROLES.map((r) => {
          const active = roleFilter === r;
          const accent = roleColors[r];
          return (
            <Pressable
              key={r}
              onPress={() => setRoleFilter(r)}
              style={[styles.chip, active && { borderColor: accent, backgroundColor: colors.primaryMuted }]}
            >
              <View style={[styles.roleDot, { backgroundColor: accent }]} />
              <Text style={[styles.chipText, active && { color: colors.text }]}>
                {tx(LFG_ROLE_LABELS[r])}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Rank Filter Strip */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hStrip}>
        {RANK_FILTER_CHIPS.map((c) => {
          const active = minRankFilter === c.value;
          return (
            <Pressable
              key={c.value}
              onPress={() => setMinRankFilter(c.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {isAr ? c.ar : c.en}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}
