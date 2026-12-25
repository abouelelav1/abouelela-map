import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useQueryClient } from '@tanstack/react-query';

import { createRun, DAMAGE, DURATION, SLOTS, type Tap } from '@/domain/academy/lasthit';
import { useAuthSession } from '@/hooks/useAuthSession';
import { analytics } from '@/services/analytics';
import { finishRun, startRun } from '@/services/academy/academyService';

import { useBestRun } from './hooks';
import { ac, acRadius } from './theme';
import { AcButton, AcText } from './ui';

type Phase = 'idle' | 'loading' | 'countdown' | 'playing' | 'saving' | 'done';
interface SlotView {
  id: number;
  siege: boolean;
  hp: number;
  maxHp: number;
}
interface Effect {
  key: number;
  text: string;
  gold: boolean;
}
interface Result {
  gold: number;
  lastHits: number;
  total: number;
  record: boolean;
  note: string;
}
interface Board {
  slots: (SlotView | null)[];
  left: number;
  gold: number;
  combo: number;
}
const EMPTY: Board = { slots: Array.from({ length: SLOTS }, () => null), left: DURATION / 1000, gold: 0, combo: 0 };

function CreepArt({ siege }: { siege: boolean }) {
  return siege ? (
    <Svg width={100} height={80} viewBox="0 0 80 64">
      <G stroke={ac.outline} strokeWidth={3.5} strokeLinejoin="round">
        <Path d="M14 40H62L56 24H30Z" fill={ac.red} />
        <Path d="M34 26L6 12L4 22L28 36Z" fill={ac.soft} />
        <Circle cx={26} cy={48} r={11} fill={ac.gold} />
        <Circle cx={54} cy={48} r={11} fill={ac.gold} />
      </G>
    </Svg>
  ) : (
    <Svg width={80} height={80} viewBox="0 0 64 64">
      <G stroke={ac.outline} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M18 60V40Q18 32 32 32Q46 32 46 40V60Z" fill={ac.red} />
        <Path d="M16 30Q16 10 32 10Q48 10 48 30Z" fill={ac.soft} />
        <Path d="M20 30H44V38H20Z" fill={ac.bg} />
        <Path d="M32 10V3" />
        <Path d="M54 58V22" />
        <Path d="M54 22L49 14L54 6L59 14Z" fill={ac.gold} />
        <Path d="M6 38H24V50Q15 60 6 50Z" fill={ac.gold} />
      </G>
      <Circle cx={28} cy={34} r={2} fill={ac.gold} />
      <Circle cx={37} cy={34} r={2} fill={ac.gold} />
    </Svg>
  );
}

function Slot({ index, view, effect, disabled, onHit }: { index: number; view: SlotView | null; effect?: Effect; disabled: boolean; onHit: () => void }) {
  const ready = view !== null && view.hp <= DAMAGE;
  return (
    <Pressable
      disabled={disabled}
      onPressIn={onHit}
      accessibilityRole="button"
      accessibilityLabel={`مكان ${index + 1}${ready ? '، اضرب دلوقتي' : ''}`}
      style={[styles.slot, ready && styles.slotReady]}
    >
      {effect ? (
        <Animated.View key={effect.key} exiting={FadeOutUp.duration(500)} style={styles.effect} pointerEvents="none">
          <AcText face="display" size={28} color={effect.gold ? ac.gold : ac.text}>{effect.text}</AcText>
        </Animated.View>
      ) : null}
      {view ? (
        <>
          <CreepArt siege={view.siege} />
          <View style={styles.bar}>
            <LinearGradient colors={ready ? ['#FFE29A', '#F59E0B'] : ['#FF8A7A', '#DC2626']} style={[styles.hp, { width: `${Math.max(0, (view.hp / view.maxHp) * 100)}%` }]} />
            <View style={[styles.mark, { left: `${(DAMAGE / view.maxHp) * 100}%` }]} />
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

/** Last-hit game: tap the minion when its health passes the white line. 40 seconds. */
export function Trainer() {
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const best = useBestRun();
  const [phase, setPhase] = useState<Phase>('idle');
  const [count, setCount] = useState(3);
  const [board, setBoard] = useState<Board>(EMPTY);
  const [effects, setEffects] = useState<Record<number, Effect | undefined>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [run, setRun] = useState(() => createRun(1));
  const game = useRef({ id: null as string | null, start: 0, taps: [] as Tap[], key: 0, shown: '' });

  const begin = async () => {
    setError('');
    setPhase('loading');
    try {
      const created = userId ? await startRun() : { id: null, seed: Math.floor(Math.random() * 2 ** 31) };
      game.current = { ...game.current, id: created.id, taps: [], shown: '' };
      setRun(createRun(created.seed));
      setEffects({});
      setBoard(EMPTY);
      setCount(3);
      setPhase('countdown');
    } catch {
      setError('مقدرناش نبدأ جولة. اتأكد من النت وجرّب تاني.');
      setPhase('idle');
    }
  };

  useEffect(() => {
    if (phase !== 'countdown') return;
    const timer = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else {
        game.current.start = performance.now();
        setPhase('playing');
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [phase, count]);

  const finish = useCallback(async () => {
    run.advance(DURATION);
    const { score } = run;
    const base: Result = { gold: score.gold, lastHits: score.lastHits, total: score.total, record: false, note: '' };
    analytics.track({ name: 'training_finished', gold: score.gold });
    const { id, taps } = game.current;
    if (id) {
      setPhase('saving');
      try {
        setResult({ ...base, ...(await finishRun(id, taps)) });
        void qc.invalidateQueries({ queryKey: ['academy'] });
      } catch {
        setResult({ ...base, note: 'النتيجة متسجلتش. اتأكد من النت.' });
      }
    } else {
      setResult(base);
    }
    setPhase('done');
  }, [qc, run]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let frame = 0;
    const loop = () => {
      const t = performance.now() - game.current.start;
      if (t >= DURATION) {
        void finish();
        return;
      }
      run.advance(t);
      const slots = Array.from({ length: SLOTS }, (_, i): SlotView | null => {
        const c = run.creepIn(i, t);
        return c ? { id: c.id, siege: c.siege, hp: run.hpAt(c, t), maxHp: c.maxHp } : null;
      });
      const next: Board = { slots, left: Math.ceil((DURATION - t) / 1000), gold: run.score.gold, combo: run.score.combo };
      // Re-render only when something on screen changed, not on every frame.
      const shown = JSON.stringify(next);
      if (shown !== game.current.shown) {
        game.current.shown = shown;
        setBoard(next);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase, run, finish]);

  const hit = (slot: number) => {
    if (phase !== 'playing') return;
    const t = Math.round(performance.now() - game.current.start);
    if (t < 0 || t >= DURATION) return;
    const { result: kind, gold } = run.tap(slot, t);
    if (kind === 'cooldown' || kind === 'empty') return;
    game.current.taps.push([slot, t]);
    game.current.key += 1;
    const effect: Effect = { key: game.current.key, text: kind === 'gold' ? `+${gold}` : 'بدري!', gold: kind === 'gold' };
    setEffects((prev) => ({ ...prev, [slot]: effect }));
    setTimeout(() => setEffects((prev) => (prev[slot]?.key === effect.key ? { ...prev, [slot]: undefined } : prev)), 350);
    if (kind === 'gold' && Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const live = phase === 'playing';
  const stats: [string, number][] = [['الوقت', live ? board.left : phase === 'done' ? 0 : 40], ['الذهب', board.gold], ['ورا بعض', board.combo]];

  return (
    <View style={styles.panel}>
      <View style={styles.stats}>
        {stats.map(([label, value], i) => (
          <View key={label} style={styles.flex}>
            <AcText size={14} color={ac.soft}>{label}</AcText>
            <AcText face="display" size={28} color={i === 1 ? ac.gold : ac.text}>{String(value)}</AcText>
          </View>
        ))}
      </View>
      <View>
        <View style={styles.grid}>
          {board.slots.map((view, i) => (
            <Slot key={i} index={i} view={live ? view : null} effect={live ? effects[i] : undefined} disabled={!live} onHit={() => hit(i)} />
          ))}
        </View>
        {live ? null : (
          <View style={styles.cover}>
            {phase === 'countdown' ? <AcText face="display" size={90} color={ac.gold}>{String(count)}</AcText> : null}
            {phase === 'loading' || phase === 'saving' ? (
              <AcText face="semibold" size={18} color={ac.text}>{phase === 'loading' ? 'بنجهّز الجولة…' : 'بنسجّل النتيجة…'}</AcText>
            ) : null}
            {phase === 'idle' ? (
              <>
                <AcText size={17} color={ac.text} style={styles.center}>
                  استنى شريط الدم يعدّي الخط الأبيض ويقلب أصفر، وبعدين المس الجندي. الجولة 40 ثانية.
                </AcText>
                <AcButton label="ابدأ الجولة" onPress={() => void begin()} />
                {typeof best.data === 'number' ? <AcText color={ac.soft}>{`أحسن نتيجة ليك: ${best.data}`}</AcText> : null}
                {error ? <AcText face="semibold" color={ac.gold} style={styles.center} live>{error}</AcText> : null}
              </>
            ) : null}
            {phase === 'done' && result ? (
              <>
                <AcText face="display" size={56} color={ac.gold} live>{String(result.gold)}</AcText>
                <AcText size={17} color={ac.text} style={styles.center}>{`ذهب، من ${result.lastHits} ضربة أخيرة من أصل ${result.total}`}</AcText>
                {result.record ? <AcText face="bold" color={ac.gold}>دي أحسن نتيجة ليك!</AcText> : null}
                {result.note ? <AcText color={ac.gold} style={styles.center}>{result.note}</AcText> : null}
                <View style={styles.actions}>
                  <AcButton label="العب تاني" onPress={() => void begin()} />
                  <AcButton
                    label="تحدّى صاحبك"
                    tone="line"
                    color={ac.text}
                    onPress={() => void Share.share({ message: `جمعت ${result.gold} ذهب في تدريب الضربة الأخيرة على MOBA PRO. تقدر تعدّيني؟` }).catch(() => undefined)}
                  />
                </View>
                {userId ? null : (
                  <Pressable onPress={() => router.push('/auth/register')} accessibilityRole="link" style={styles.link}>
                    <AcText face="bold" color={ac.text} style={styles.underline}>اعمل حساب عشان نتيجتك تدخل الترتيب</AcText>
                  </Pressable>
                )}
              </>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: ac.panel, borderRadius: acRadius, padding: 12, gap: 10 },
  stats: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot: { width: '48%', flexGrow: 1, height: 164, alignItems: 'center', justifyContent: 'flex-end', gap: 8, padding: 12, borderRadius: acRadius, borderWidth: 2, borderColor: ac.panel2, backgroundColor: ac.arena },
  slotReady: { borderColor: ac.goldLight, backgroundColor: ac.goldSoft, boxShadow: '0 0 18px rgba(245,158,11,0.55)' },
  effect: { position: 'absolute', top: 8, zIndex: 2 },
  // Health empties the same way in both languages.
  bar: { direction: 'ltr', width: '100%', maxWidth: 160, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: ac.purpleLight, backgroundColor: ac.bg, padding: 2, justifyContent: 'center' },
  hp: { height: 13, borderRadius: 3 },
  mark: { position: 'absolute', top: -4, bottom: -4, width: 3, borderRadius: 2, backgroundColor: ac.text },
  cover: { ...StyleSheet.absoluteFill, borderRadius: acRadius, backgroundColor: 'rgba(9,9,15,0.92)', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 16 },
  center: { textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  link: { minHeight: 44, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline', textDecorationColor: ac.gold },
});
