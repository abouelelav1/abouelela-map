import { ChevronLeft, ChevronRight, Pause, Play as PlayIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { RoleIcon } from '@/components/ui/RoleIcon';
import { boardAt, UNITS, type Play, type Spot, type UnitId } from '@/domain/academy/plays';
import { isRTL } from '@/lib/rtl';

import { MapBoard } from './MapBoard';
import { ac, acRadius } from './theme';
import { AcText } from './ui';

const TOKEN = 26;
const MOVE_MS = 1600;
/** Reading time: a base plus the length of the text. */
const stepMs = (text: string) => MOVE_MS + 1800 + text.length * 45;

function Unit({ id, at, down, size }: { id: UnitId; at: Spot; down: boolean; size: number }) {
  const still = useReducedMotion();
  const scale = size / 400;
  const [tx, ty] = [at[0] * scale - TOKEN / 2, at[1] * scale - TOKEN / 2];
  const x = useSharedValue(tx);
  const y = useSharedValue(ty);
  const shown = useSharedValue(1);
  useEffect(() => {
    const to = { duration: still ? 0 : MOVE_MS, easing: Easing.inOut(Easing.cubic) };
    x.value = withTiming(tx, to);
    y.value = withTiming(ty, to);
    // A fallen unit fades after the others have arrived.
    shown.value = withDelay(down && !still ? MOVE_MS : 0, withTiming(down ? 0.2 : 1, { duration: 300 }));
  }, [tx, ty, down, still, x, y, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const u = UNITS[id];
  return (
    <Animated.View style={[styles.token, { backgroundColor: u.enemy ? ac.red : ac.blue }, style]}>
      <RoleIcon role={u.role} size={16} color={ac.surface} />
    </Animated.View>
  );
}

function Focus({ at, size }: { at: Spot; size: number }) {
  const still = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!still) pulse.value = withRepeat(withSequence(withTiming(1.25, { duration: 600 }), withTiming(1, { duration: 600 })), -1);
  }, [still, pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return <Animated.View style={[styles.focus, { left: (at[0] * size) / 400 - 28, top: (at[1] * size) / 400 - 28 }, style]} />;
}

/** Plays a plan on the map: units walk to their places while the text explains why. */
export function PlayMap({ play }: { play: Play }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [size, setSize] = useState(0);
  const last = play.steps.length - 1;
  const current = play.steps[step]!;
  const board = boardAt(play, step);

  useEffect(() => {
    if (!playing || step >= last) return;
    const timer = setTimeout(() => setStep(step + 1), stepMs(current.text));
    return () => clearTimeout(timer);
  }, [playing, step, last, current.text]);

  const go = (to: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(last, to)));
  };
  const ended = step === last;
  const toggle = () => {
    if (ended) {
      setStep(0);
      setPlaying(true);
    } else setPlaying(!playing);
  };
  const [Back, Next] = isRTL() ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  const PlayButton = playing && !ended ? Pause : PlayIcon;

  return (
    <View style={styles.panel}>
      <View style={styles.map} onLayout={(e) => setSize(e.nativeEvent.layout.width)}>
        <MapBoard label={`${play.title}: ${current.text}`} />
        {size > 0 ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {current.focus ? <Focus key={step} at={current.focus} size={size} /> : null}
            {(Object.entries(board) as [UnitId, { at: Spot; down: boolean }][]).map(([id, u]) => (
              <Unit key={id} id={id} at={u.at} down={u.down} size={size} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.dots}>
        {play.steps.map((s, i) => (
          <Pressable key={s.text} onPress={() => go(i)} accessibilityRole="button" accessibilityLabel={`خطوة ${i + 1}`} style={styles.dotHit}>
            <View style={[styles.dot, i <= step && { backgroundColor: ac.gold }]} />
          </Pressable>
        ))}
      </View>
      <AcText face="semibold" size={18} color={ac.surface} style={styles.text} live>{`${step + 1}. ${current.text}`}</AcText>
      <View style={styles.controls}>
        <Pressable onPress={() => go(step - 1)} disabled={step === 0} accessibilityRole="button" accessibilityLabel="الخطوة اللي قبلها" style={[styles.control, step === 0 && styles.off]}>
          <Back size={24} color={ac.surface} />
        </Pressable>
        <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={ended ? 'شغّل من الأول' : playing ? 'وقّف' : 'شغّل'} style={[styles.control, styles.main]}>
          <PlayButton size={24} color={ac.ink} />
        </Pressable>
        <Pressable onPress={() => go(step + 1)} disabled={ended} accessibilityRole="button" accessibilityLabel="الخطوة اللي بعدها" style={[styles.control, ended && styles.off]}>
          <Next size={24} color={ac.surface} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: ac.forest, borderRadius: acRadius, padding: 12, gap: 10 },
  // Map coordinates start at the left in both languages.
  map: { direction: 'ltr', width: '100%', aspectRatio: 1 },
  token: { position: 'absolute', left: 0, top: 0, width: TOKEN, height: TOKEN, borderRadius: TOKEN / 2, borderWidth: 2, borderColor: ac.surface, alignItems: 'center', justifyContent: 'center' },
  focus: { position: 'absolute', width: 56, height: 56, borderRadius: 28, borderWidth: 4, borderColor: ac.gold },
  dots: { flexDirection: 'row', gap: 6 },
  dotHit: { flex: 1, height: 24, justifyContent: 'center' },
  dot: { height: 6, borderRadius: 3, backgroundColor: ac.forest2 },
  text: { minHeight: 96 },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  control: { width: 52, height: 48, borderRadius: acRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: ac.forest2 },
  main: { width: 84, backgroundColor: ac.gold },
  off: { opacity: 0.4 },
});
