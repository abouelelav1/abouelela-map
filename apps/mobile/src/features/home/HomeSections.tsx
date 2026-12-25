import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/ui/SectionHeader';
import { LESSONS } from '@/domain/academy/lessons';
import { isPassed } from '@/domain/academy/progress';
import { HOME_TOOLS } from '@/domain/navigation/sections';
import { useLessonScores } from '@/features/academy/hooks';
import { useArcadeStatus } from '@/features/arcade/hooks';
import { useCoachProgress } from '@/features/coach/hooks';
import { useLiveStreams } from '@/features/community/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { SCENARIOS } from '@/repositories/coachRepository';
import { spacing } from '@/theme';

import { SectionTile } from './SectionTile';

/** What is still waiting today in the four sections worth opening every day. */
function useNotes(isAr: boolean) {
  const { progress } = useCoachProgress();
  const { userId } = useAuthSession();
  const arena = useArcadeStatus().data;
  const streams = useLiveStreams();
  const scores = useLessonScores().data ?? {};
  const situations = SCENARIOS.filter((x) => (progress.maps[x.id] ?? 0) < 100).length;
  const live = streams.sample ? 0 : streams.items.length;
  const passed = LESSONS.filter((l) => isPassed(scores, l.slug)).length;
  const tx = (ar: string, en: string) => (isAr ? ar : en);
  const chestReady = arena && !arena.chestOpened && arena.rounds >= arena.roundsNeeded;
  return {
    coach: situations ? tx(`${situations} موقف على الخريطة مستنيين قرارك`, `${situations} map situations await your call`) : tx('حليت كل المواقف. اختبر نفسك في بطل', 'All solved. Test yourself with a hero'),
    arcade:
      !userId || !arena ? tx('العب واكسب كوينز و XP كل يوم', 'Play and earn Coins and XP daily')
      : chestReady ? tx('الصندوق اليومي جاهز يتفتح', 'Your daily chest is ready')
      : !arena.spun ? tx('عندك لفة مجانية على العجلة', 'You have a free wheel spin')
      : !arena.chestOpened ? tx(`الصندوق: ${arena.rounds} من ${arena.roundsNeeded} جولات`, `Chest: ${arena.rounds} of ${arena.roundsNeeded} rounds`)
      : tx('خلصت جوايز النهارده. العب للتسلية', 'Prizes done for today. Play for fun'),
    academy: tx(`خلّصت ${passed} درس من ${LESSONS.length}`, `${passed} of ${LESSONS.length} lessons done`),
    community: live ? tx(`${live} لايف دلوقتي`, `${live} live now`) : tx('كوميكس، شروحات، ولايفات', 'Comics, guides and live streams'),
  };
}

/** Home's doors: the daily four, the game tools and the two stores, all in the same frame. */
export function HomeSections() {
  const isAr = useLocale().locale === 'ar';
  const notes = useNotes(isAr);
  const all = () => router.push('/explore');
  return (
    <>
      <View style={styles.section}>
        <SectionHeader title={isAr ? 'العب واتعلم' : 'Play and learn'} actionLabel={isAr ? 'كل الأقسام' : 'All sections'} onAction={all} />
        <View style={styles.grid}>
          <SectionTile name="coach" note={notes.coach} />
          <SectionTile name="arcade" note={notes.arcade} />
          <SectionTile name="academy" note={notes.academy} />
          <SectionTile name="community" note={notes.community} />
        </View>
      </View>
      <View style={styles.section}>
        <SectionHeader title={isAr ? 'أدوات اللعب' : 'Game tools'} />
        <View style={styles.tools}>
          {HOME_TOOLS.map((name) => (
            <SectionTile key={name} name={name} />
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <SectionHeader title={isAr ? 'المتجر' : 'Store'} />
        <View style={styles.grid}>
          <SectionTile name="cosmetics" note={isAr ? 'إطارات وغلافات وألقاب لبروفايلك' : 'Frames, covers and titles for your profile'} />
          <SectionTile name="stores" note={isAr ? 'عروض شحن وإكسسوارات وكافيهات' : 'Top-up, gear and café offers'} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
