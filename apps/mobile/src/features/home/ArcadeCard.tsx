import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { ArenaIcon } from '@/features/arcade/art';
import { useArcadeStatus } from '@/features/arcade/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** Home's door to the arena, with what is still waiting today. */
export function ArcadeCard() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const s = useArcadeStatus().data;
  const open = () => router.push('/arcade');
  const waiting = !userId || !s ? null
    : !s.chestOpened && s.rounds >= s.roundsNeeded ? (isAr ? 'الصندوق اليومي جاهز يتفتح' : 'Your daily chest is ready')
    : !s.spun ? (isAr ? 'عندك لفة مجانية على العجلة' : 'You have a free wheel spin')
    : !s.chestOpened ? (isAr ? `الصندوق: ${s.rounds} من ${s.roundsNeeded} جولات` : `Chest: ${s.rounds} of ${s.roundsNeeded} rounds`) : null;
  return (
    <View style={styles.section}>
      <SectionHeader title={isAr ? 'ساحة الألعاب' : 'Games arena'} actionLabel={isAr ? 'العب' : 'Play'} onAction={open} />
      <TacticalFrame onPress={open} accessibilityLabel={isAr ? 'افتح ساحة الألعاب' : 'Open the games arena'} contentStyle={styles.row}>
        <ArenaIcon name="gamepad" size={56} />
        <View style={styles.flex}>
          <Text style={styles.title}>{isAr ? 'العب واكسب كوينز و XP كل يوم' : 'Play and earn Coins and XP daily'}</Text>
          <Text style={styles.sub}>{waiting ?? (isAr ? 'خمن البطل، تحدي الكاونتر، وعجلة مجانية' : 'Shadows, counters and a free wheel')}</Text>
        </View>
        <ArenaIcon name="chest" size={56} />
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
