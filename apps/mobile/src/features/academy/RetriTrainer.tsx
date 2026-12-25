import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Lock, Star, Zap } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { gameAsset } from '@/assets';
import {
  createRound,
  isOpen,
  RETRI_LEVELS,
  RETRI_PATCH,
  retriDamage,
  ROUNDS,
  roundAt,
  scoreRound,
  stars,
  totalStars,
  type MonsterKind,
  type Outcome,
  type Presses,
  type RetriLevel,
  type RoundResult,
} from '@/domain/academy/retri';
import { analytics } from '@/services/analytics';

import { useRetriProgress, useSaveRetri } from './retriStore';
import { ac, acRadius } from './theme';
import { AcButton, AcText } from './ui';

const num = (n: number) => Math.max(0, Math.ceil(n)).toLocaleString('en-US');
/** One block of a Turtle or Lord health bar, as in the game. */
const SEGMENT = 2000;

const MESSAGE: Record<Outcome, string> = {
  won: 'خطفتها!',
  stolen: 'الخصم خطفها',
  early: 'بدري! الريتري ضاع',
  late: 'ماتت بضربة عادية',
};
const HINT: Record<Exclude<Outcome, 'won'>, string> = {
  stolen: 'كان في مداك واتأخرت. جهّز صباعك قبل الخط بشوية.',
  early: 'الدم كان لسه أعلى من ضرر الريتري.',
  late: 'استنيت زيادة لحد ما الضرب العادي خلّصها.',
};

/** Our own drawings: a shelled river beast and a horned one. */
function MonsterArt({ kind }: { kind: MonsterKind }) {
  return (
    <Svg width={170} height={130} viewBox="0 0 170 130">
      <G stroke={ac.outline} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
        {kind === 'turtle' ? (
          <>
            <Path d="M28 96L18 118H44L52 100M118 100L126 118H152L142 96" fill={ac.turtle} />
            <Path d="M20 96Q24 34 85 28Q146 34 150 96Z" fill={ac.monster} />
            <Path d="M85 28V96M52 40L60 96M118 40L110 96M30 66H140" fill="none" />
            <Path d="M136 74Q166 66 162 90Q156 104 134 98Z" fill={ac.turtle} />
            <Path d="M14 98H156" />
          </>
        ) : (
          <>
            <Path d="M50 40Q28 34 20 10Q46 16 62 30M120 40Q142 34 150 10Q124 16 108 30" fill={ac.lane} />
            <Path d="M30 122Q26 62 60 36Q85 22 110 36Q144 62 140 122Z" fill={ac.redDeep} />
            <Path d="M58 122L70 92H100L112 122Z" fill={ac.gold} />
            <Path d="M66 78H104" />
          </>
        )}
      </G>
      <Circle cx={kind === 'turtle' ? 150 : 68} cy={kind === 'turtle' ? 82 : 60} r={4.5} fill={ac.gold} />
      {kind === 'lord' ? <Circle cx={102} cy={60} r={4.5} fill={ac.gold} /> : null}
    </Svg>
  );
}

const Stars = ({ n, size = 16, off = ac.line }: { n: number; size?: number; off?: string }) => (
  <View style={styles.row}>
    {[1, 2, 3].map((i) => (
      <Star key={i} size={size} color={i <= n ? ac.gold : off} fill={i <= n ? ac.gold : 'transparent'} />
    ))}
  </View>
);

export function RetriTrainer() {
  const progress = useRetriProgress();
  const save = useSaveRetri();
  const [level, setLevel] = useState<RetriLevel | null>(null);
  const done = progress.data ?? {};

  if (level) {
    const next = RETRI_LEVELS.find((l) => l.id === level.id + 1) ?? null;
    return (
      <Match
        key={level.id}
        level={level}
        onFinish={(results) => {
          analytics.track({ name: 'retri_level_finished', level: level.id, stars: stars(results) });
          save.mutate({ level: level.id, results });
        }}
        onExit={() => setLevel(null)}
        onNext={next ? () => setLevel(next) : null}
      />
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <AcText face="bold">{`نجومك: ${totalStars(done)} من ${RETRI_LEVELS.length * 3}`}</AcText>
      <View style={styles.levels}>
        {RETRI_LEVELS.map((l) => {
          const open = isOpen(done, l.id);
          return (
            <Pressable
              key={l.id}
              disabled={!open}
              onPress={() => setLevel(l)}
              accessibilityRole="button"
              accessibilityState={{ disabled: !open }}
              accessibilityLabel={`مرحلة ${l.id}: ${l.name}${open ? `، ${done[l.id]?.stars ?? 0} نجوم` : '، مقفولة'}`}
              style={({ pressed }) => [styles.level, !open && styles.locked, pressed && { borderColor: ac.purpleLight }]}
            >
              <View style={styles.badge}>
                {open ? <AcText face="display" size={22} color={ac.gold}>{String(l.id)}</AcText> : <Lock size={18} color={ac.soft} />}
              </View>
              <View style={styles.flex}>
                <AcText face="bold">{l.name}</AcText>
                <AcText size={13} color={ac.muted}>{`${l.monster === 'turtle' ? 'تيرتل' : 'لورد'} · الدقيقة ${l.minute} · ريتري ${num(retriDamage(l.minute))}`}</AcText>
              </View>
              {open ? <Stars n={done[l.id]?.stars ?? 0} /> : null}
            </Pressable>
          );
        })}
      </View>
      <AcText size={13} color={ac.muted}>
        {`أرقام الريتري ودم التيرتل واللورد من باتش ${RETRI_PATCH}. سرعة الضرب وضرر المهارة وسرعة الخصم من عندنا للتدريب.`}
      </AcText>
    </View>
  );
}

type Phase = 'ready' | 'countdown' | 'playing' | 'result' | 'done';

function Match({ level, onFinish, onExit, onNext }: { level: RetriLevel; onFinish: (r: RoundResult[]) => void; onExit: () => void; onNext: (() => void) | null }) {
  const still = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('ready');
  const [count, setCount] = useState(3);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [round, setRound] = useState(() => createRound(level, Math.floor(Math.random() * 2 ** 31)));
  const [hp, setHp] = useState(round.startHp);
  const [used, setUsed] = useState({ skill: false, retri: false });
  const game = useRef({ start: 0, presses: { skillAt: null, retriAt: null } as Presses });
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const start = () => {
    const next = createRound(level, Math.floor(Math.random() * 2 ** 31));
    game.current.presses = { skillAt: null, retriAt: null };
    setRound(next);
    setHp(next.startHp);
    setUsed({ skill: false, retri: false });
    setCount(3);
    setPhase('countdown');
  };

  useEffect(() => {
    if (phase !== 'countdown') return;
    const timer = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else {
        game.current.start = performance.now();
        setPhase('playing');
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [phase, count]);

  const settle = useCallback(() => {
    const result = scoreRound(round, game.current.presses);
    const all = [...results, result];
    setResults(all);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(result.outcome === 'won' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    if (all.length >= ROUNDS) onFinish(all);
    setPhase('result');
  }, [round, results, onFinish]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let frame = 0;
    let last = round.startHp;
    const loop = () => {
      const s = roundAt(round, game.current.presses, performance.now() - game.current.start);
      if (s.hp !== last) {
        last = s.hp;
        setHp(s.hp);
      }
      if (s.outcome) settle();
      else frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase, round, settle]);

  const press = (kind: 'skill' | 'retri') => {
    if (phase !== 'playing' || used[kind]) return;
    const t = Math.round(performance.now() - game.current.start);
    game.current.presses = { ...game.current.presses, [kind === 'skill' ? 'skillAt' : 'retriAt']: t };
    setUsed((u) => ({ ...u, [kind]: true }));
    if (Platform.OS !== 'web') void Haptics.impactAsync(kind === 'retri' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
    if (!still) shake.value = withSequence(withTiming(-8, { duration: 40 }), withTiming(8, { duration: 60 }), withTiming(0, { duration: 60 }));
  };

  const result = results.at(-1);
  const live = phase === 'playing';
  const segments = Math.floor(round.maxHp / SEGMENT);
  const icon = gameAsset('spells', 'retribution');
  const share = (v: number) => `${(Math.max(0, v) / round.maxHp) * 100}%` as const;
  const earned = stars(results);
  const points = results.reduce((a, r) => a + r.points, 0);

  return (
    <View style={styles.panel}>
      <View style={styles.between}>
        <AcText face="display" size={22} color={ac.gold}>{`${level.id}. ${level.name}`}</AcText>
        <View style={styles.row}>
          {Array.from({ length: ROUNDS }, (_, i) => (
            <View key={i} style={[styles.pip, results[i] && { backgroundColor: results[i].outcome === 'won' ? ac.gold : ac.red }]} />
          ))}
        </View>
      </View>
      <View style={styles.arena}>
        <Animated.View style={shakeStyle}><MonsterArt kind={level.monster} /></Animated.View>
        <View style={styles.bar}>
          <LinearGradient colors={['#FF8A7A', '#EF4444', '#B91C1C']} style={[styles.hp, { width: share(hp) }]} />
          {Array.from({ length: segments }, (_, i) => (
            <View key={i} style={[styles.tick, { left: share((i + 1) * SEGMENT) }]} />
          ))}
          {level.line ? <View style={[styles.line, { left: share(round.retri) }]} /> : null}
        </View>
        <View style={styles.between}>
          <AcText face="bold" color={ac.text}>{level.numbers ? `دم الوحش ${num(hp)}` : 'كل خانة 2000 دم'}</AcText>
          <AcText face="bold" color={ac.gold}>{`الريتري ${num(round.retri)}`}</AcText>
        </View>
      </View>
      <View style={styles.actions}>
        {level.skill > 0 ? (
          <Pressable onPressIn={() => press('skill')} disabled={!live || used.skill} accessibilityRole="button" accessibilityLabel="المهارة" style={[styles.action, styles.skill, (!live || used.skill) && styles.used]}>
            <Zap size={30} color={ac.text} fill={ac.text} />
            <AcText face="bold" size={13} color={ac.text}>{`مهارة ${num(round.skill)}`}</AcText>
          </Pressable>
        ) : null}
        <Pressable onPressIn={() => press('retri')} disabled={!live || used.retri} accessibilityRole="button" accessibilityLabel="ريتري" style={[styles.action, styles.retri, (!live || used.retri) && styles.used]}>
          {icon ? <Image source={icon} style={styles.icon} contentFit="cover" /> : <Star size={34} color={ac.bg} />}
          <AcText face="bold" size={15} color={ac.bg}>ريتري</AcText>
        </Pressable>
      </View>

      {live ? null : (
        <View style={styles.cover}>
          {phase === 'ready' ? (
            <>
              <AcText size={17} color={ac.text} style={styles.center}>{level.tip}</AcText>
              <AcText color={ac.soft} style={styles.center}>{`${ROUNDS} جولات، واكسب اتنين عشان تعدّي.`}</AcText>
              <AcButton label="ابدأ" onPress={start} />
              <AcButton label="كل المراحل" tone="line" color={ac.text} onPress={onExit} />
            </>
          ) : null}
          {phase === 'countdown' ? <AcText face="display" size={90} color={ac.gold}>{String(count)}</AcText> : null}
          {phase === 'result' && result ? (
            <>
              <AcText face="display" size={34} color={result.outcome === 'won' ? ac.gold : ac.text} live>{MESSAGE[result.outcome]}</AcText>
              <AcText size={17} color={ac.text} style={styles.center}>
                {result.outcome === 'won' ? `ضغطت بعد ${((result.reaction ?? 0) / 1000).toFixed(2)} ثانية. ${result.points} نقطة${result.combo ? '، ومعاهم بونص الكومبو' : ''}.` : HINT[result.outcome]}
              </AcText>
              <AcButton label={results.length >= ROUNDS ? 'شوف النتيجة' : 'الجولة اللي بعدها'} onPress={() => (results.length >= ROUNDS ? setPhase('done') : start())} />
            </>
          ) : null}
          {phase === 'done' ? (
            <>
              <Stars n={earned} size={40} off={ac.panel2} />
              <AcText face="display" size={30} color={ac.gold} live>{earned ? 'عدّيت المرحلة' : 'جرّب تاني'}</AcText>
              <AcText color={ac.text} style={styles.center}>{`${results.filter((r) => r.outcome === 'won').length} من ${ROUNDS} · ${points} نقطة${earned === 2 ? '. للنجمة التالتة اضغط أسرع في التلاتة.' : ''}`}</AcText>
              {earned && onNext ? <AcButton label="المرحلة الجاية" onPress={onNext} /> : null}
              <AcButton label="العب تاني" tone={earned && onNext ? 'line' : 'gold'} color={ac.text} onPress={() => { setResults([]); start(); }} />
              <AcButton label="كل المراحل" tone="line" color={ac.text} onPress={onExit} />
            </>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', alignSelf: 'stretch', gap: 8 },
  center: { textAlign: 'center' },
  levels: { gap: 8 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, padding: 10, borderRadius: acRadius, borderWidth: 1, borderColor: ac.line, backgroundColor: ac.panel },
  locked: { opacity: 0.55 },
  badge: { width: 42, height: 42, borderRadius: acRadius, backgroundColor: ac.panel2, alignItems: 'center', justifyContent: 'center' },
  panel: { backgroundColor: ac.panel, borderRadius: acRadius, padding: 14, gap: 14, minHeight: 470 },
  pip: { width: 14, height: 14, borderRadius: 7, backgroundColor: ac.panel2, borderWidth: 2, borderColor: ac.bg },
  arena: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 12, borderRadius: acRadius, backgroundColor: ac.arena, padding: 14 },
  // Health empties the same way in both languages.
  bar: { direction: 'ltr', width: '100%', height: 30, borderRadius: 6, borderWidth: 2, borderColor: ac.purpleLight, backgroundColor: ac.bg, boxShadow: '0 0 14px rgba(239,68,68,0.45)' },
  hp: { height: 26, borderRadius: 4 },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 1.5, backgroundColor: ac.bg },
  line: { position: 'absolute', top: -7, bottom: -7, width: 4, borderRadius: 2, backgroundColor: ac.goldLight, boxShadow: '0 0 10px #FBBF24' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  action: { width: 116, height: 104, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 2 },
  skill: { backgroundColor: ac.purple, borderWidth: 2, borderColor: ac.purpleLight, boxShadow: '0 0 18px rgba(124,58,237,0.6)' },
  retri: { backgroundColor: ac.gold, borderWidth: 2, borderColor: '#FFE29A', boxShadow: '0 0 22px rgba(245,158,11,0.6)' },
  used: { opacity: 0.4 },
  icon: { width: 58, height: 58, borderRadius: 29 },
  cover: { ...StyleSheet.absoluteFill, borderRadius: acRadius, backgroundColor: 'rgba(9,9,15,0.92)', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
});
