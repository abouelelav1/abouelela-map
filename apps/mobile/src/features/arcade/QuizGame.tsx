import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Check, Flame, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { gameAsset } from '@/assets';
import { HERO_SHADOWS } from '@/assets/heroShadows.generated';
import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { SECONDS } from '@/domain/arcade/rules';
import { percent } from '@/domain/official/meta';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import type { RoundAnswers } from '@/services/arcade/arcadeService';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import type { ArcadeData, Round } from './hooks';

const REVEAL_MS = 1300;

/** "Guess the shadow" and "Speed counter": ten timed questions with the answer shown after each. */
export function QuizGame({ game, round, data, onDone }: { game: 'shadow' | 'counter'; round: Round; data: ArcadeData; onDone: (answers: RoundAnswers, local: { score: number; timeMs: null }) => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const [at, setAt] = useState(0);
  /** undefined = still choosing, null = time ran out. */
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const [combo, setCombo] = useState(0);
  const [right, setRight] = useState(0);
  const answers = useRef<{ i: number; a: string | null }[]>([]);
  const bar = useSharedValue(1);
  const limit = SECONDS[game] * 1000;
  const q = round.questions[at];
  const total = round.questions.length;
  const answered = picked !== undefined;

  const choose = (choice: string | null) => {
    if (!q || answered) return;
    const good = choice === q.answer;
    answers.current.push({ i: q.index, a: choice });
    setPicked(choice);
    setCombo((c) => (good ? c + 1 : 0));
    if (good) setRight((r) => r + 1);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(good ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  };
  const latest = useRef(choose);
  useEffect(() => {
    latest.current = choose;
  });

  useEffect(() => {
    if (answered) {
      cancelAnimation(bar);
      return;
    }
    bar.value = 1;
    bar.value = withTiming(0, { duration: limit, easing: Easing.linear });
    const timer = setTimeout(() => latest.current(null), limit);
    return () => clearTimeout(timer);
  }, [at, answered, bar, limit]);

  useEffect(() => {
    if (!answered) return;
    const timer = setTimeout(() => {
      if (at + 1 < total) {
        setAt(at + 1);
        setPicked(undefined);
      } else onDone({ answers: answers.current }, { score: Math.round((right / total) * 100), timeMs: null });
    }, REVEAL_MS);
    return () => clearTimeout(timer);
    // `right` is already final here: it changes together with `picked`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered, at, total]);

  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%`, backgroundColor: bar.value < 0.3 ? '#EF4444' : '#FBBF24' }));
  if (!q) return null;
  const enemy = data.heroById.get(q.hero)!;
  const name = (id: string) => l(data.heroById.get(id)!.name);

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Text numeric style={styles.count}>{`${at + 1} / ${total}`}</Text>
        <View style={styles.combo}>
          <Flame size={16} color={combo > 1 ? colors.goldHighlight : colors.textMuted} fill={combo > 1 ? colors.gold : 'none'} />
          <Text style={[styles.comboText, combo > 1 && styles.comboOn]}>{isAr ? `${combo} ورا بعض` : `${combo} in a row`}</Text>
        </View>
        <Text style={styles.count}>{isAr ? `${right} صح` : `${right} right`}</Text>
      </View>
      <View style={styles.track}><Animated.View style={[styles.bar, barStyle]} /></View>

      <ChamferBox corners={tactical.goldEdge} cut={16} style={styles.stage}>
        {game === 'shadow' ? (
          <Animated.View key={`${at}-${answered}`} entering={FadeIn.duration(answered ? 350 : 200)}>
            <Image source={answered ? gameAsset('heroes', q.hero) : HERO_SHADOWS[q.hero]} style={styles.shadow} contentFit="contain" accessibilityLabel={answered ? name(q.hero) : isAr ? 'ظل بطل' : 'Hero shadow'} />
          </Animated.View>
        ) : (
          <Animated.View key={at} entering={FadeInDown.duration(220)} style={styles.enemy}>
            <HeroAvatar hero={enemy} size={104} ringColor={colors.danger} />
            <Text style={styles.enemyName}>{name(q.hero)}</Text>
          </Animated.View>
        )}
        <Text style={styles.ask}>
          {answered
            ? picked === q.answer
              ? isAr ? 'صح!' : 'Right!'
              : isAr ? `${picked === null ? 'الوقت خلص.' : 'لأ.'} الإجابة ${name(q.answer)}` : `${picked === null ? 'Time is up.' : 'No.'} It is ${name(q.answer)}`
            : game === 'shadow' ? (isAr ? 'مين البطل ده؟' : 'Who is this hero?') : isAr ? 'مين بيكسبه؟' : 'Who beats this hero?'}
        </Text>
        {answered && q.delta ? <Text style={styles.why}>{isAr ? `فرق ${percent(q.delta)} في نسبة الفوز (رسمي)` : `${percent(q.delta)} win-rate difference (official)`}</Text> : null}
      </ChamferBox>

      <View style={game === 'counter' ? styles.row : styles.grid}>
        {q.options.map((id) => {
          const good = answered && id === q.answer;
          const bad = answered && id === picked && !good;
          return (
            <Pressable key={`${at}-${id}`} onPress={() => choose(id)} disabled={answered} accessibilityRole="button" accessibilityLabel={name(id)} accessibilityState={{ disabled: answered, selected: id === picked }} style={({ pressed }) => [game === 'counter' ? styles.third : styles.half, pressed && styles.pressed, answered && !good && !bad && styles.dim]}>
              <ChamferBox cut={10} stroke={good ? colors.success : bad ? colors.danger : tactical.steelLight} fill={good ? ['#0F3D2E', '#0B2A20'] : bad ? ['#4A1518', '#2A0D0F'] : undefined} style={game === 'counter' ? styles.optionTall : styles.option}>
                {game === 'counter' ? <HeroAvatar hero={data.heroById.get(id)!} size={64} glow={false} /> : null}
                <Text style={styles.optionText} numberOfLines={1} adjustsFontSizeToFit>{name(id)}</Text>
                {good ? <Check size={18} color={colors.success} /> : bad ? <X size={18} color={colors.danger} /> : null}
              </ChamferBox>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, minWidth: 60 },
  combo: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  comboText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  comboOn: { color: colors.goldHighlight },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 4 },
  stage: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.lg, minHeight: 264 },
  shadow: { width: 190, height: 190 },
  enemy: { alignItems: 'center', gap: spacing.sm },
  enemyName: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black },
  ask: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'center' },
  why: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { width: '48.5%', flexGrow: 1 },
  third: { flex: 1 },
  option: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  optionTall: { minHeight: 128, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.sm },
  optionText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'center' },
  pressed: { opacity: 0.8 },
  dim: { opacity: 0.45 },
});
