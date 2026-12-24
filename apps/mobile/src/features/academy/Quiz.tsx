import { router, type Href } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Lesson } from '@/domain/academy/lessons';
import { gradeQuiz } from '@/domain/academy/progress';
import { useAuthSession } from '@/hooks/useAuthSession';
import { analytics } from '@/services/analytics';

import { useSaveScore } from './hooks';
import { ac, acRadius } from './theme';
import { AcButton, AcText } from './ui';

export function Quiz({ lesson, next }: { lesson: Lesson; next: Lesson | null }) {
  const { userId } = useAuthSession();
  const save = useSaveScore();
  const [answers, setAnswers] = useState<(number | null)[]>(() => lesson.quiz.map(() => null));
  const [result, setResult] = useState<{ score: number; passed: boolean } | null>(null);
  const [error, setError] = useState('');

  const submit = () => {
    if (answers.includes(null)) {
      setError('جاوب على كل الأسئلة الأول.');
      return;
    }
    setError('');
    const graded = gradeQuiz(lesson.quiz, answers);
    setResult(graded);
    analytics.track({ name: 'lesson_quiz_done', lesson: lesson.slug, score: graded.score });
    save.mutate({ slug: lesson.slug, score: graded.score });
  };

  return (
    <View style={styles.stack}>
      {lesson.quiz.map((q, qi) => (
        <View key={q.q} style={styles.question}>
          <AcText face="bold" size={18}>{`${qi + 1}. ${q.q}`}</AcText>
          {q.options.map((option, oi) => {
            const chosen = answers[qi] === oi;
            const right = result !== null && q.answer === oi;
            const wrong = result !== null && chosen && !right;
            return (
              <Pressable
                key={option}
                disabled={result !== null}
                onPress={() => setAnswers((prev) => prev.map((a, i) => (i === qi ? oi : a)))}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen, disabled: result !== null }}
                style={[styles.option, chosen && styles.chosen, right && styles.right, wrong && styles.wrong]}
              >
                <View style={[styles.radio, chosen && styles.radioOn]} />
                <AcText style={styles.flex}>{option}</AcText>
                {right ? <Check size={22} color={ac.moss} /> : null}
                {wrong ? <X size={22} color={ac.redDeep} /> : null}
              </Pressable>
            );
          })}
          {result ? <AcText size={15} color={ac.muted}>{q.why}</AcText> : null}
        </View>
      ))}
      {error ? <AcText face="semibold" color={ac.redDeep} live>{error}</AcText> : null}
      {result ? (
        <View style={styles.result}>
          <AcText face="display" size={24} live>{`${result.passed ? 'عدّيت الدرس' : 'محتاج مراجعة'}: ${result.score} من ${lesson.quiz.length}`}</AcText>
          {result.passed ? null : <AcText>اقرا الدرس تاني وحاول. النجاح من إجابتين صح.</AcText>}
          {userId ? null : <AcText color={ac.muted}>النتيجة محفوظة على الموبايل ده بس. اعمل حساب عشان متضيعش.</AcText>}
          {result.passed && next ? (
            <AcButton label={`الدرس اللي بعده: ${next.title}`} onPress={() => router.replace(`/academy/learn/${next.slug}` as Href)} />
          ) : null}
          <AcButton
            label="حل تاني"
            tone="line"
            onPress={() => {
              setResult(null);
              setAnswers(lesson.quiz.map(() => null));
            }}
          />
        </View>
      ) : (
        <AcButton label="شوف نتيجتي" tone="ink" onPress={submit} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 26 },
  question: { gap: 8 },
  option: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderColor: ac.line, borderRadius: acRadius, backgroundColor: ac.surface, paddingHorizontal: 14, paddingVertical: 6 },
  chosen: { borderColor: ac.blue },
  right: { borderColor: ac.moss, backgroundColor: ac.mint },
  wrong: { borderColor: ac.redDeep, backgroundColor: ac.redSoft },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: ac.muted },
  radioOn: { borderColor: ac.blue, borderWidth: 6 },
  flex: { flex: 1 },
  result: { gap: 12, borderWidth: 1, borderColor: ac.line, borderRadius: acRadius, backgroundColor: ac.surface, padding: 18 },
});
