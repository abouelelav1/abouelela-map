import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { average, REACTION_TRIES } from '@/domain/arcade/rules';
import { useLocale } from '@/hooks/useLocale';
import type { RoundAnswers } from '@/services/arcade/arcadeService';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import type { Round } from './hooks';

type Step = 'ready' | 'wait' | 'go' | 'early' | 'slow' | 'shown';
const COLOR: Record<Step, string> = { ready: '#1E2027', wait: '#7F1D1D', go: '#059669', early: '#78350F', slow: '#78350F', shown: '#1E2027' };
/** Faster than this is a guess, not a reaction; the server refuses it too. */
const HUMAN_MS = 100;
const SLOW_MS = 2500;

export function ReactionGame({ round, onDone }: { round: Round; onDone: (answers: RoundAnswers, local: { score: number; timeMs: number }) => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const [step, setStep] = useState<Step>('ready');
  const [times, setTimes] = useState<number[]>([]);
  const shownAt = useRef(0);
  const wait = round.waits[times.length] ?? 2000;

  useEffect(() => {
    if (step === 'wait') {
      const timer = setTimeout(() => setStep('go'), wait);
      return () => clearTimeout(timer);
    }
    if (step === 'go') {
      // The clock starts with the frame that shows green.
      const frame = requestAnimationFrame(() => {
        shownAt.current = performance.now();
      });
      const timer = setTimeout(() => setStep('slow'), SLOW_MS);
      return () => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        shownAt.current = 0;
      };
    }
    return undefined;
  }, [step, wait]);

  const press = () => {
    if (step === 'wait') {
      setStep('early');
      return;
    }
    if (step !== 'go') {
      setStep('wait');
      return;
    }
    const ms = shownAt.current ? Math.round(performance.now() - shownAt.current) : 0;
    if (ms < HUMAN_MS) {
      setStep('early');
      return;
    }
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const next = [...times, ms];
    setTimes(next);
    if (next.length === REACTION_TRIES) {
      const avg = average(next);
      onDone({ times: next }, { score: avg <= 260 ? 100 : avg <= 310 ? 80 : avg <= 370 ? 60 : avg <= 470 ? 40 : 20, timeMs: avg });
    } else setStep('shown');
  };

  const last = times.at(-1);
  const text: Record<Step, [string, string]> = {
    ready: isAr ? ['دوس عشان تبدأ', 'هتبقى حمرا، استنى لحد ما تخضر'] : ['Tap to start', 'It turns red. Wait for green'],
    wait: isAr ? ['استنى…', 'ماتدوسش دلوقتي'] : ['Wait…', 'Do not tap yet'],
    go: isAr ? ['دوس!', ' '] : ['Tap!', ' '],
    early: isAr ? ['بدري!', 'دوس عشان تعيد المحاولة'] : ['Too early!', 'Tap to repeat this try'],
    slow: isAr ? ['نمت؟ 😴', 'دوس عشان تعيد المحاولة'] : ['Asleep? 😴', 'Tap to repeat this try'],
    shown: isAr ? [`${last} مللي ثانية`, 'دوس للمحاولة اللي بعدها'] : [`${last} ms`, 'Tap for the next try'],
  };
  return (
    <View style={styles.wrap}>
      {/* The raw touch start: a button would add its own press delay to the result. */}
      <View onStartShouldSetResponder={() => true} onResponderGrant={press} onAccessibilityTap={press} accessible accessibilityRole="button" accessibilityLabel={text[step][0]} accessibilityLiveRegion="assertive" style={[styles.pad, { backgroundColor: COLOR[step], borderColor: step === 'go' ? '#6EE7B7' : tactical.goldEdge }]}>
        <Text style={styles.big}>{text[step][0]}</Text>
        <Text style={styles.sub}>{text[step][1]}</Text>
      </View>
      <View style={styles.tries}>
        {Array.from({ length: REACTION_TRIES }, (_, i) => (
          <View key={i} style={[styles.try, i === times.length && styles.tryOn]}>
            <Text numeric style={styles.tryText}>{times[i] ?? '–'}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.avg}>{times.length ? (isAr ? `المتوسط: ${average(times)} مللي ثانية` : `Average: ${average(times)} ms`) : ' '}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  pad: { minHeight: 380, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  big: { color: colors.text, fontSize: 38, lineHeight: 56, fontWeight: fontWeight.black, textAlign: 'center' },
  sub: { color: colors.text, fontSize: fontSize.md, textAlign: 'center' },
  tries: { flexDirection: 'row', gap: spacing.sm },
  try: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  tryOn: { borderColor: colors.goldHighlight },
  tryText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  avg: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'center' },
});
