import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { SectionHeader } from '@/components/ui';
import { APP_SECTIONS, SECTION_GROUPS } from '@/domain/navigation/sections';
import { SectionTile } from '@/features/home/SectionTile';
import { useLocale } from '@/hooks/useLocale';
import { spacing } from '@/theme';

const PER_ROW = 4;

/** Every section of the app on one page, grouped. */
export default function ExploreScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <Screen back title={t('explore.title')} subtitle={t('explore.subtitle')}>
      {SECTION_GROUPS.map((group) => {
        const sections = APP_SECTIONS.filter((x) => x.group === group.key);
        const empty = (PER_ROW - (sections.length % PER_ROW)) % PER_ROW;
        return (
          <View key={group.key} style={styles.group}>
            <SectionHeader title={group[locale]} />
            <View style={styles.grid}>
              {sections.map((x) => (
                <SectionTile key={x.key} name={x.key} />
              ))}
              {/* Keeps the last row's tiles the same width as the rest. */}
              {Array.from({ length: empty }, (_, i) => (
                <View key={i} style={styles.blank} />
              ))}
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  blank: { width: '23%', flexGrow: 1 },
});
