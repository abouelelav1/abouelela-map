import type { Hero } from '@abouelela/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Play } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import { useHeroesByIds } from '@/db';
import { gameClock, lessonUrl, type LessonKind, type MatchLesson } from '@/domain/coach/lessons';
import { openLink } from '@/features/community/actions';
import { useLocale } from '@/hooks/useLocale';
import { isSupabaseConfigured } from '@/lib/supabase';
import { analytics } from '@/services/analytics';
import { fetchMatchLessons } from '@/services/coach/coachService';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

const PAGE = 15;
/** The lessons are Arabic in both languages: a sentence that starts with an English name must still read from the right. */
const arabic = (text: string) => `\u200F${text}`;
const KINDS: Record<LessonKind, { ar: string; en: string }> = {
  fight: { ar: 'فايت', en: 'Fight' },
  objective: { ar: 'Lord / Turtle', en: 'Lord / Turtle' },
  tower: { ar: 'أبراج', en: 'Towers' },
  rotation: { ar: 'روتيشن', en: 'Rotation' },
  mistake: { ar: 'غلطة', en: 'Mistake' },
  ending: { ar: 'إنهاء الجيم', en: 'Ending' },
};

export function useMatchLessons(heroId: string | null) {
  return useInfiniteQuery({
    queryKey: ['coach', 'lessons', heroId],
    queryFn: ({ pageParam }) => fetchMatchLessons(heroId, PAGE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
    enabled: isSupabaseConfigured(),
    staleTime: 10 * 60_000,
  });
}

/** One moment: what happened, why, what to learn from it, and the video at that second. */
export function LessonCard({ lesson }: { lesson: MatchLesson }) {
  const isAr = useLocale().locale === 'ar';
  const heroes = useHeroesByIds(lesson.heroIds);
  const watch = () => {
    analytics.track({ name: 'match_lesson_opened', lesson: lesson.id });
    void openLink(lessonUrl(lesson), isAr);
  };
  return (
    <ChamferBox style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.kind}>{KINDS[lesson.kind][isAr ? 'ar' : 'en']}</Text>
        <Text numeric style={styles.clock}>{gameClock(lesson.clock)}</Text>
        <View style={styles.faces}>{(heroes.data ?? []).slice(0, 5).map((h) => <HeroAvatar key={h.id} hero={h} size={30} />)}</View>
      </View>
      <Text style={styles.lesson}>{arabic(lesson.lesson)}</Text>
      <Text style={styles.text}>{arabic(lesson.what)}</Text>
      {lesson.why ? <Text style={styles.text}>{arabic(`ليه؟ ${lesson.why}`)}</Text> : null}
      <View style={styles.foot}>
        <Text style={styles.match} numberOfLines={2}>{lesson.match}</Text>
        <Pressable onPress={watch} accessibilityRole="link" accessibilityLabel={isAr ? 'شوف اللقطة على يوتيوب' : 'Watch the moment on YouTube'} style={({ pressed }) => [styles.watch, pressed && styles.pressed]}>
          <Play size={15} color={colors.goldHighlight} fill={colors.goldHighlight} />
          <Text style={styles.watchText}>{isAr ? 'شوف اللقطة' : 'Watch'}</Text>
        </Pressable>
      </View>
    </ChamferBox>
  );
}

/** Two lessons with this hero on his own page. Nothing at all while there are none. */
export function HeroLessons({ hero }: { hero: Hero }) {
  const isAr = useLocale().locale === 'ar';
  const lessons = useMatchLessons(hero.id).data?.pages.flat() ?? [];
  if (!lessons.length) return null;
  return (
    <View style={styles.stack}>
      <Text style={styles.title}>{isAr ? `${hero.name.ar} في ماتشات المحترفين` : `${hero.name.en} in pro matches`}</Text>
      {lessons.slice(0, 2).map((l) => <LessonCard key={l.id} lesson={l} />)}
      {lessons.length > 2 ? <GradientButton variant="ghost" label={isAr ? 'كل الدروس' : 'All lessons'} onPress={() => router.push({ pathname: '/coach/lessons', params: { hero: hero.id } })} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.lg, lineHeight: 28, fontWeight: fontWeight.bold, textAlign: 'left' },
  card: { padding: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  kind: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  clock: { color: colors.textSecondary, fontSize: fontSize.sm },
  faces: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
  lesson: { color: colors.text, fontSize: fontSize.md, lineHeight: 25, fontWeight: fontWeight.bold, textAlign: 'left' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 22, textAlign: 'left' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: 1, borderTopColor: tactical.steel, paddingTop: spacing.sm },
  match: { flex: 1, color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
  watch: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm },
  watchText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
});
