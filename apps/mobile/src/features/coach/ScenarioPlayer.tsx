import { type Hero, type OptionKey, type Scenario, type ScenarioOption } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { Clock, RotateCcw } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import type { Saved } from './hooks';
import { CoachCard, CoachSays, markOf, OptionCard, PrizeLine, Verdict } from './parts';
import { TacticalMapSimulator } from './TacticalMapSimulator';

/** Time to read a move while the heroes walk. */
const readingMs = (text: string) => 2200 + text.length * 45;

interface ScenarioPlayerProps {
  scenario: Scenario;
  heroById: ReadonlyMap<string, Pick<Hero, 'id' | 'name'>>;
  /** Called once, with the first decision. */
  onDecide: (key: OptionKey) => void;
  saved?: Saved;
  nextLabel: string;
  onNext: () => void;
}

/** One situation: choose a spot, then watch what it leads to, and what the right call would have done. Give it a `key` per situation. */
export function ScenarioPlayer({ scenario, heroById, onDecide, saved, nextLabel, onNext }: ScenarioPlayerProps) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const [selected, setSelected] = useState<OptionKey | null>(null);
  const [decision, setDecision] = useState<OptionKey | null>(null);
  /** What the map is playing: the player's decision, or the best one after it. */
  const [shown, setShown] = useState<OptionKey | null>(null);
  const [step, setStep] = useState(0);

  const option = (key: OptionKey | null): ScenarioOption | null => scenario.options.find((o) => o.key === key) ?? null;
  const playing = option(shown);
  const best = scenario.options.find((o) => o.grade === 100)!;
  const ended = playing !== null && step >= playing.steps.length;
  const text = playing && step > 0 ? l(playing.steps[step - 1]!.text) : '';

  // The first move starts by itself; each next one after there was time to read.
  useEffect(() => {
    if (!playing || step >= playing.steps.length) return;
    const timer = setTimeout(() => setStep(step + 1), step === 0 ? 500 : readingMs(text));
    return () => clearTimeout(timer);
  }, [playing, step, text]);

  const choose = (key: OptionKey) => {
    if (decision) return;
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setSelected(key);
  };
  const play = (key: OptionKey) => {
    setShown(key);
    setStep(0);
  };
  const confirm = () => {
    if (!selected || decision) return;
    const grade = option(selected)!.grade;
    if (Platform.OS !== 'web') void Haptics.notificationAsync(grade === 100 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    setDecision(selected);
    play(selected);
    onDecide(selected);
  };

  return (
    <View style={styles.stack}>
      <View style={styles.frame}>
        <View style={styles.bar}>
          <Text style={styles.barTitle} numberOfLines={1}>{isAr ? 'خريطة الموقف التكتيكية • 5v5' : 'Tactical map • 5v5'}</Text>
          <View style={styles.clock}>
            <Text numeric style={styles.clockText}>{scenario.clock}</Text>
            <Clock size={15} color={colors.goldHighlight} />
          </View>
        </View>
        <TacticalMapSimulator scenario={scenario} heroById={heroById} playing={playing} step={step} selected={shown ?? selected} onSelect={decision ? undefined : choose} />
        <View style={styles.status}><Text style={styles.statusText}>{l(scenario.status)}</Text></View>
      </View>

      {!decision ? (
        <CoachCard>
          <CoachSays>{l(scenario.question)}</CoachSays>
          <View style={styles.options} accessibilityRole="radiogroup">
            {scenario.options.map((o) => (
              <OptionCard key={o.key} onMap optionKey={o.key} label={l(o.label)} tag={l(o.tag)} selected={selected === o.key} mark={null} onPress={() => choose(o.key)} />
            ))}
          </View>
          <GradientButton label={isAr ? 'تأكيد القرار' : 'Confirm decision'} disabled={!selected} onPress={confirm} />
        </CoachCard>
      ) : playing ? (
        <CoachCard>
          <OptionCard onMap optionKey={playing.key} label={l(playing.label)} selected mark={ended || shown !== decision ? markOf(playing.grade) : null} />
          <View style={styles.moves}>
            {playing.steps.slice(0, Math.max(1, step)).map((s, i) => (
              step === 0 ? null : (
                <Animated.View key={`${playing.key}${i}`} entering={FadeInDown.duration(260)} style={styles.move}>
                  <View style={[styles.moveNo, i === step - 1 && !ended && styles.moveNow]}><Text numeric style={styles.moveNoText}>{i + 1}</Text></View>
                  <Text style={[styles.moveText, i < step - 1 && !ended && styles.movePast]} accessibilityLiveRegion={i === step - 1 ? 'polite' : 'none'}>{l(s.text)}</Text>
                </Animated.View>
              )
            ))}
          </View>
          {ended ? (
            <>
              <Verdict grade={playing.grade} />
              <CoachSays>{l(playing.lesson)}</CoachSays>
              {shown === decision ? <PrizeLine saved={saved} /> : null}
              {shown === decision && playing.grade < 100 ? <GradientButton label={isAr ? 'وريني القرار الصح' : 'Show me the right call'} onPress={() => play(best.key)} /> : null}
              <GradientButton label={nextLabel} variant={shown === decision && playing.grade < 100 ? 'ghost' : 'gold'} onPress={onNext} />
              <Pressable onPress={() => play(playing.key)} accessibilityRole="button" style={({ pressed }) => [styles.replay, pressed && styles.pressed]}>
                <RotateCcw size={16} color={colors.textSecondary} />
                <Text style={styles.replayText}>{isAr ? 'اتفرج تاني' : 'Watch again'}</Text>
              </Pressable>
            </>
          ) : (
            <GradientButton label={isAr ? 'التالي' : 'Next move'} variant="ghost" onPress={() => setStep(step + 1)} />
          )}
        </CoachCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  // Wider than the cards, for a roomier map.
  frame: { marginHorizontal: -spacing.md, borderWidth: 1.5, borderColor: tactical.steel, borderRadius: 10, overflow: 'hidden', backgroundColor: tactical.gunmetalDeep },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: '#221A3D', borderBottomWidth: 1.5, borderBottomColor: tactical.goldEdge },
  barTitle: { flexShrink: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  clockText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  status: { alignItems: 'center', paddingVertical: 6, borderTopWidth: 1, borderTopColor: tactical.steel },
  statusText: { color: '#FF8A8A', fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  options: { gap: spacing.sm },
  moves: { gap: spacing.sm, minHeight: 96 },
  move: { flexDirection: 'row', gap: spacing.sm },
  moveNo: { width: 24, height: 24, borderRadius: 12, backgroundColor: tactical.steel, alignItems: 'center', justifyContent: 'center' },
  moveNow: { backgroundColor: '#7C3AED' },
  moveNoText: { color: colors.text, fontSize: 13, lineHeight: 17, fontWeight: fontWeight.bold },
  moveText: { flex: 1, color: colors.text, fontSize: fontSize.sm, lineHeight: 23, textAlign: 'left' },
  movePast: { color: colors.textSecondary },
  replay: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: spacing.lg },
  replayText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.7 },
});
