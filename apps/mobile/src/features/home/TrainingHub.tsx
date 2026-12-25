import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { GraduationCap } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { gameAsset } from '@/assets';
import { Text } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { LESSONS } from '@/domain/academy/lessons';
import { isPassed } from '@/domain/academy/progress';
import { RETRI_LEVELS, totalStars } from '@/domain/academy/retri';
import { useLessonScores } from '@/features/academy/hooks';
import { useRetriProgress } from '@/features/academy/retriStore';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, spacing, tactical } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <View style={styles.progress}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round((value / max) * 100)}%` }]} />
      </View>
      <Text numeric style={styles.count} accessibilityLabel={label}>{`${value}/${max}`}</Text>
    </View>
  );
}

/** The two things worth opening every day: the Academy lessons and the Retribution game, with the player's own progress. */
export function TrainingHub() {
  const isAr = useLocale().locale === 'ar';
  const scores = useLessonScores().data ?? {};
  const retri = useRetriProgress().data ?? {};
  const passed = LESSONS.filter((l) => isPassed(scores, l.slug)).length;
  const icon = gameAsset('spells', 'retribution');
  return (
    <View style={styles.section}>
      <SectionHeader title={isAr ? 'اتمرّن واتعلم' : 'Train and learn'} accent={colors.gold} />
      <View style={styles.row}>
        <TacticalFrame cut={12} hazard={false} style={styles.pod} contentStyle={styles.content} onPress={() => router.push('/academy' as Href)} accessibilityLabel={isAr ? 'الأكاديمية' : 'Academy'}>
          <View style={[styles.icon, styles.academy]}>
            <GraduationCap size={28} color={tactical.goldBright} />
          </View>
          <Text style={styles.title}>{isAr ? 'الأكاديمية' : 'Academy'}</Text>
          <Text style={styles.sub} numberOfLines={2}>{isAr ? 'دروس وخطط متحركة على الخريطة' : 'Lessons and animated plays (in Arabic)'}</Text>
          <Progress value={passed} max={LESSONS.length} label={isAr ? `خلّصت ${passed} درس من ${LESSONS.length}` : `${passed} of ${LESSONS.length} lessons done`} />
        </TacticalFrame>
        <TacticalFrame cut={12} hazard={false} style={styles.pod} contentStyle={styles.content} onPress={() => router.push('/academy/train' as Href)} accessibilityLabel={isAr ? 'تحدي الريتري' : 'Retribution game'}>
          {icon ? <Image source={icon} style={styles.icon} contentFit="cover" /> : null}
          <Text style={styles.title}>{isAr ? 'تحدي الريتري' : 'Retribution game'}</Text>
          <Text style={styles.sub} numberOfLines={2}>{isAr ? 'اخطف اللورد قبل الخصم، 10 مراحل' : 'Steal the Lord first, 10 levels'}</Text>
          <Progress value={totalStars(retri)} max={RETRI_LEVELS.length * 3} label={isAr ? `${totalStars(retri)} نجمة` : `${totalStars(retri)} stars`} />
        </TacticalFrame>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  pod: { flex: 1 },
  content: { flex: 1, padding: spacing.md, gap: spacing.xs, minHeight: 168 },
  icon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: tactical.goldEdge },
  academy: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#173F2E' },
  title: { color: colors.text, fontSize: fontSize.md, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 24, textAlign: 'left' },
  sub: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18, textAlign: 'left' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 'auto' },
  track: { flex: 1, height: 6, backgroundColor: tactical.gunmetalDeep, borderWidth: 1, borderColor: tactical.steel, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: tactical.goldBright },
  count: { color: tactical.goldBright, fontSize: fontSize.xs, fontFamily: fontFamilyFor('rajdhani', '700') },
});
