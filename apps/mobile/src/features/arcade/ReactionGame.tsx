import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { gameAsset } from '@/assets';
import { Text } from '@/components/ui/AppText';
import { average, REACTION_TRIES } from '@/domain/arcade/rules';
import { useLocale } from '@/hooks/useLocale';
import type { RoundAnswers } from '@/services/arcade/arcadeService';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import type { Round } from './hooks';

type Step = 'ready' | 'wait' | 'go' | 'early' | 'slow' | 'shown';
const COLOR: Record<Step, string> = { ready: '#14151A', wait: '#3B0D12', go: '#04543B', early: '#3F2208', slow: '#3F2208', shown: '#14151A' };
/** Faster than this is a guess, not a reaction; the server refuses it too. */
const HUMAN_MS = 100;
const SLOW_MS = 2500;

const GLOW: Record<Step, string> = { ready: '#A78BFA', wait: '#EF4444', go: '#34F5A6', early: '#F59E0B', slow: '#F59E0B', shown: '#FBBF24' };
const CORE = 176;
const TICKS = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);

/** Retribution inside an energy ring. The colour flips with the same frame as the pad; the pulse only decorates. */
function Core({ step }: { step: Step }) {
  const still = useReducedMotion();
  const pulse = useSharedValue(0);
  const go = step === 'go';
  useEffect(() => {
    cancelAnimation(pulse);
    pulse.value = 0;
    if (!still && (go || step === 'wait')) pulse.value = withRepeat(withTiming(1, { duration: go ? 260 : 900, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [go, step, still, pulse]);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.12 }], opacity: 1 - pulse.value * 0.35 }));
  const color = GLOW[step];
  const icon = gameAsset('spells', 'retribution');
  return (
    <View style={styles.core} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, styles.halo, { borderColor: color, boxShadow: `0 0 ${go ? 60 : 22}px ${go ? 14 : 2}px ${color}` }, halo]} />
      <Svg width={CORE} height={CORE} viewBox="-88 -88 176 176" style={StyleSheet.absoluteFill}>
        <Circle r={62} fill="#09090F" stroke={color} strokeWidth={go ? 5 : 2.5} />
        {TICKS.map((a) => <Path key={a} d={`M${Math.cos(a) * 69} ${Math.sin(a) * 69}L${Math.cos(a) * 78} ${Math.sin(a) * 78}`} stroke={color} strokeWidth={3} strokeLinecap="round" strokeOpacity={go ? 1 : 0.45} />)}
      </Svg>
      {icon ? <Image source={icon} style={[styles.icon, { opacity: go ? 1 : step === 'wait' ? 0.3 : 0.75 }]} contentFit="cover" /> : null}
    </View>
  );
}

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
        <Core step={step} />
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
  core: { width: CORE, height: CORE, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  halo: { borderRadius: CORE / 2, borderWidth: 2 },
  icon: { width: 104, height: 104, borderRadius: 52 },
  big: { color: colors.text, fontSize: 38, lineHeight: 56, fontWeight: fontWeight.black, textAlign: 'center' },
  sub: { color: colors.text, fontSize: fontSize.md, textAlign: 'center' },
  tries: { flexDirection: 'row', gap: spacing.sm },
  try: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  tryOn: { borderColor: colors.goldHighlight },
  tryText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  avg: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'center' },
});
