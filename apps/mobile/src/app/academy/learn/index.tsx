import { router, type Href } from 'expo-router';
import { Check, Lock } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { LESSONS, LEVELS } from '@/domain/academy/lessons';
import { isPassed } from '@/domain/academy/progress';
import { useLessonScores, usePro } from '@/features/academy/hooks';
import { ac, acRadius } from '@/features/academy/theme';
import { AcScreen, AcText } from '@/features/academy/ui';

export default function LearnScreen() {
  const scores = useLessonScores().data ?? {};
  const { pro } = usePro();
  return (
    <AcScreen title="الدروس" intro="امشي بالترتيب زي اللاين: كل درس برج، وبيجهّزك للي بعده.">
      {([1, 2, 3] as const).map((level) => {
        const list = LESSONS.map((lesson, i) => ({ lesson, n: i + 1 })).filter(({ lesson }) => lesson.level === level);
        return (
          <View key={level} style={styles.level}>
            <AcText face="display" size={28} header>{LEVELS[level].title}</AcText>
            <AcText color={ac.muted}>{LEVELS[level].note}</AcText>
            {list.map(({ lesson, n }, i) => {
              const passed = isPassed(scores, lesson.slug);
              const locked = lesson.pro && !pro;
              return (
                <Pressable key={lesson.slug} onPress={() => router.push(`/academy/learn/${lesson.slug}` as Href)} accessibilityRole="button" style={styles.row}>
                  <View style={styles.rail}>
                    <View style={[styles.tower, passed && styles.passed, !passed && locked && styles.locked]}>
                      {passed ? <Check size={24} color={ac.surface} /> : locked ? <Lock size={20} color={ac.muted} /> : <AcText face="display" size={22} color={ac.gold}>{String(n)}</AcText>}
                    </View>
                    {i < list.length - 1 ? <View style={styles.lane} /> : null}
                  </View>
                  <View style={styles.text}>
                    <AcText face="display" size={22}>{lesson.title}</AcText>
                    <AcText>{lesson.summary}</AcText>
                    <AcText size={14} color={ac.muted}>{`${lesson.minutes} دقايق${lesson.pro ? '، برو' : ''}`}</AcText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  level: { gap: 4 },
  row: { flexDirection: 'row', gap: 14 },
  rail: { alignItems: 'center' },
  tower: { width: 48, height: 48, borderRadius: acRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: ac.ink },
  passed: { backgroundColor: ac.moss },
  locked: { backgroundColor: ac.line },
  lane: { flex: 1, width: 6, backgroundColor: ac.line },
  text: { flex: 1, paddingBottom: 18 },
});
