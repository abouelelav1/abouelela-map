import { router, type Href } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { FIRST_STEPS, SECTION_GUIDE } from '@/domain/navigation/guide';
import { APP_SECTIONS, SECTION_GROUPS, sectionOf } from '@/domain/navigation/sections';
import { SectionIcon } from '@/features/home/SectionTile';
import { useLocale } from '@/hooks/useLocale';
import { isRTL } from '@/lib/rtl';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

/** The app explained: six first steps, then what every section does, each with the way in. */
export default function GuideScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const markSeen = useSettingsStore((s) => s.markGuideSeen);
  // In braces: what the store answers is not a clean-up function, and React would call it on leaving.
  useEffect(() => {
    markSeen();
  }, [markSeen]);
  const Arrow = isRTL() ? ChevronLeft : ChevronRight;
  return (
    <Screen back title={isAr ? 'إزاي تستخدم التطبيق' : 'How to use the app'} subtitle={isAr ? 'دوس على أي حاجة تفتحها على طول' : 'Tap anything to open it'}>
      <SectionHeader title={isAr ? 'ابدأ من هنا' : 'Start here'} />
      <ChamferBox corners={tactical.goldEdge} style={styles.steps}>
        {FIRST_STEPS.map((s, i) => (
          <Pressable key={s.key} onPress={() => router.push(sectionOf(s.key)!.href as Href)} accessibilityRole="link" style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
            <View style={styles.number}><Text numeric style={styles.numberText}>{i + 1}</Text></View>
            <Text style={[styles.name, styles.flex]}>{s.title[locale]}</Text>
            <Arrow size={18} color={colors.goldHighlight} />
          </Pressable>
        ))}
      </ChamferBox>
      {SECTION_GROUPS.map((group) => (
        <View key={group.key} style={styles.group}>
          <SectionHeader title={group[locale]} />
          {APP_SECTIONS.filter((x) => x.group === group.key && x.key !== 'guide').map((x) => (
            <Pressable key={x.key} onPress={() => router.push(x.href as Href)} accessibilityRole="link" accessibilityLabel={`${x[locale]}. ${SECTION_GUIDE[x.key]?.[locale] ?? ''}`} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <SectionIcon name={x.key} size={40} />
              <View style={styles.flex}>
                <Text style={styles.name}>{x[locale]}</Text>
                <Text style={styles.text}>{SECTION_GUIDE[x.key]?.[locale] ?? ''}</Text>
              </View>
              <Arrow size={18} color={colors.textSecondary} />
            </Pressable>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  steps: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  number: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  numberText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.black },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 68, padding: spacing.md, borderWidth: 1, borderColor: tactical.steel, borderRadius: 8, backgroundColor: tactical.gunmetalDeep },
  name: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  pressed: { opacity: 0.8 },
});
