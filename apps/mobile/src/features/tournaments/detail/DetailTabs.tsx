import { Pressable, ScrollView } from 'react-native';

import { Text } from '@/components/ui/AppText';
import type { TournamentDetail } from '@/domain/tournaments/rules';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** Tab strip. */
export function DetailTabs({ c, detail }: { c: TournamentDetailController; detail: TournamentDetail }) {
  const { isAr, tab, setTab, groupsFormat, tabs } = c;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
      {tabs.map((k) => {
        const active = tab === k;
        const label = {
          overview: isAr ? 'نظرة عامة' : 'Overview',
          groups: isAr ? 'المجموعات' : 'Groups',
          bracket: groupsFormat ? (isAr ? 'الأدوار الإقصائية' : 'Playoffs') : isAr ? 'المواجهات' : 'Bracket',
          schedule: isAr ? 'المواعيد' : 'Schedule',
          players: isAr ? `المشاركين (${detail.participants.length})` : `Players (${detail.participants.length})`,
        }[k];
        return (
          <Pressable
            key={k}
            onPress={() => setTab(k)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.tabBtn, active && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
