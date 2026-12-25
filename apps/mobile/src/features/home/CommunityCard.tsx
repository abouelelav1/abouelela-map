import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { communitySampleArt, kineticArt } from '@/assets/uiArt';
import { SectionHeader } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { useLiveStreams } from '@/features/community/hooks';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

/** Home's door to the community hub; says how many creators are live. */
export function CommunityCard() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { items, sample } = useLiveStreams();
  const live = sample ? 0 : items.length;
  const open = () => router.push('/community');
  return (
    <View style={styles.section}>
      <SectionHeader title={isAr ? 'المجتمع' : 'Community'} actionLabel={isAr ? 'ادخل' : 'Open'} onAction={open} />
      <TacticalFrame onPress={open} accessibilityLabel={isAr ? 'افتح المجتمع' : 'Open the community'} contentStyle={styles.row}>
        <Image source={kineticArt.tabHome} style={styles.emblem} contentFit="contain" accessible={false} />
        <View style={styles.flex}>
          <Text style={styles.title}>{isAr ? 'كوميكس، شروحات، ولايفات' : 'Comics, guides and live streams'}</Text>
          <Text style={styles.sub}>{isAr ? 'اضحك واتعلم وابعت الكوميكس بتاعك' : 'Laugh, learn and send your own comics'}</Text>
          {live > 0 ? (
            <View style={styles.live}>
              <View style={styles.dot} />
              <Text style={styles.liveText}>{isAr ? `${live} لايف دلوقتي` : `${live} live now`}</Text>
            </View>
          ) : null}
        </View>
        <Image source={communitySampleArt['tank-heals']} style={styles.art} contentFit="cover" contentPosition="right" accessible={false} />
      </TacticalFrame>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  emblem: { width: 46, height: 46 },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  sub: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  art: { width: 84, height: 72, borderRadius: 6, borderWidth: 1.5, borderColor: '#E8D5A3' },
  live: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: tactical.live },
  liveText: { color: colors.danger, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
