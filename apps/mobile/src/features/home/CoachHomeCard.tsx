import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { useCoachProgress } from '@/features/coach/hooks';
import { CoachAvatar } from '@/features/coach/parts';
import { useLocale } from '@/hooks/useLocale';
import { SCENARIOS } from '@/repositories/coachRepository';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** Home's door to the coach. */
export function CoachHomeCard() {
  const isAr = useLocale().locale === 'ar';
  const { progress } = useCoachProgress();
  const left = SCENARIOS.filter((s) => (progress.maps[s.id] ?? 0) < 100).length;
  const open = () => router.push('/coach');
  return (
    <View style={styles.section}>
      <SectionHeader title={isAr ? 'المدرب الذكي AI' : 'AI Coach'} actionLabel={isAr ? 'ابدأ' : 'Start'} onAction={open} />
      <TacticalFrame onPress={open} accessibilityLabel={isAr ? 'افتح المدرب الذكي' : 'Open the AI coach'} contentStyle={styles.row}>
        <CoachAvatar size={58} />
        <View style={styles.flex}>
          <Text style={styles.title}>{isAr ? 'هتقف فين وتعمل إيه؟' : 'Where do you stand, and what do you do?'}</Text>
          <Text style={styles.sub}>{left ? (isAr ? `${left} موقف على خريطة متحركة مستنيين قرارك` : `${left} situations on a live map await your call`) : isAr ? 'حليت كل المواقف. اختبر نفسك في بطل' : 'All situations solved. Test yourself with a hero'}</Text>
        </View>
      </TacticalFrame>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  sub: { color: colors.goldHighlight, fontSize: fontSize.sm, textAlign: 'left' },
});
