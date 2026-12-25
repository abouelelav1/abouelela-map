import {
  buildTest, castHero, hasOwnQuestions, MASTERY_LEVEL_LABELS, MASTERY_LEVELS, type CoachQuestion, type Hero, type OptionKey,
} from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { HeroAvatar } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import type { HeroLevel } from '@/domain/coach/progress';
import { useDrillsDone } from '@/features/mastery/hooks';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { QUESTIONS, SCENARIOS } from '@/repositories/coachRepository';
import { getMasteryPlan } from '@/repositories/masteryRepository';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { useSubmitTest } from './hooks';
import { CoachCard, CoachSays, FOCUS_ADVICE, FOCUS_NAMES, LEVEL_COLORS, markOf, OptionCard, PrizeLine, Verdict } from './parts';
import { ScenarioPlayer } from './ScenarioPlayer';

interface HeroTestProps {
  hero: Hero;
  heroes: readonly Hero[];
  past: HeroLevel | null;
  onTop: () => void;
}

/** Intro → five situations with the coach's comment after each → level, weak points and what to train. */
export function HeroTest({ hero, heroes, past, onTop }: HeroTestProps) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const { t } = useTranslation();
  const heroById = useMemo(() => new Map(heroes.map((h) => [h.id, h])), [heroes]);
  // The questions are chosen once per attempt, not again when the result is saved.
  const [turn, setTurn] = useState(past?.attempts ?? 0);
  const items = useMemo(() => buildTest(hero, QUESTIONS, SCENARIOS, turn), [hero, turn]);
  const [at, setAt] = useState(-1);
  const [answers, setAnswers] = useState<Record<string, OptionKey>>({});
  const submit = useSubmitTest(hero.id);
  const name = l(hero.name);

  const answer = (key: string, choice: OptionKey) => setAnswers((a) => ({ ...a, [key]: choice }));
  const next = () => {
    onTop();
    if (at === items.length - 1) submit.mutate({ items, answers });
    setAt(at + 1);
  };
  const again = () => {
    submit.reset();
    setAnswers({});
    setTurn(turn + 1);
    setAt(0);
    onTop();
  };

  if (at === -1) {
    const own = hasOwnQuestions(hero.id, QUESTIONS);
    return (
      <CoachCard>
        <View style={styles.center}>
          <HeroAvatar hero={hero} size={96} />
          {past ? <Text style={styles.muted}>{isAr ? `أحسن مستوى ليك: ${MASTERY_LEVEL_LABELS[past.level].ar} (${past.best}%)` : `Your best level: ${MASTERY_LEVEL_LABELS[past.level].en} (${past.best}%)`}</Text> : null}
        </View>
        <CoachSays>{isAr ? `5 مواقف حقيقية بـ ${name}. مفيش أرقام تتحفظ: عايز أعرف بتفكر إزاي.` : `Five real situations with ${name}. No numbers to memorise: I want to see how you think.`}</CoachSays>
        {own ? null : (
          <Text style={styles.muted}>{isAr ? `أسئلة ${name} الخاصة لسه مش جاهزة، فالاختبار ده على دوره: ${hero.roles.map((r) => t(`roles.${r}`)).join('، ')}.` : `${name}'s own questions are not ready yet, so this test is about the role: ${hero.roles.map((r) => t(`roles.${r}`)).join(', ')}.`}</Text>
        )}
        <Text style={styles.muted}>{isAr ? 'كل مستوى جديد بيكسبك XP وكوينز، والاختبار بيتحسب مرة في اليوم لكل بطل.' : 'Every new level earns XP and Coins. A test counts once a day per hero.'}</Text>
        <GradientButton label={isAr ? 'ابدأ الاختبار' : 'Start the test'} onPress={() => setAt(0)} />
      </CoachCard>
    );
  }

  const item = items[at];
  if (item) {
    const last = at === items.length - 1;
    const nextLabel = last ? (isAr ? 'شوف النتيجة' : 'See your result') : isAr ? 'السؤال اللي بعده' : 'Next question';
    return (
      <View style={styles.stack}>
        <View style={styles.dots} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: items.length, now: at + 1 }} accessibilityLabel={isAr ? `سؤال ${at + 1} من ${items.length}` : `Question ${at + 1} of ${items.length}`}>
          {items.map((x, i) => <View key={x.key} style={[styles.dot, i < at && styles.dotDone, i === at && styles.dotNow]} />)}
        </View>
        {item.kind === 'question' ? (
          <Question key={item.key} question={item.question} nextLabel={nextLabel} onAnswer={(c) => answer(item.key, c)} onNext={next} />
        ) : (
          <ScenarioPlayer key={item.key} scenario={castHero(item.scenario, hero.id)} heroById={heroById} onDecide={(c) => answer(item.key, c)} nextLabel={nextLabel} onNext={next} />
        )}
      </View>
    );
  }
  return <Result hero={hero} submit={submit} onAgain={again} />;
}

function Question({ question, nextLabel, onAnswer, onNext }: { question: CoachQuestion; nextLabel: string; onAnswer: (key: OptionKey) => void; onNext: () => void }) {
  const isAr = useLocale().locale === 'ar';
  const l = useLocalized();
  const [selected, setSelected] = useState<OptionKey | null>(null);
  const [done, setDone] = useState(false);
  const chosen = question.options.find((o) => o.key === selected);
  const confirm = () => {
    if (!chosen) return;
    if (Platform.OS !== 'web') void Haptics.notificationAsync(chosen.grade === 100 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    setDone(true);
    onAnswer(chosen.key);
  };
  return (
    <CoachCard>
      <CoachSays>{l(question.situation)}</CoachSays>
      <View style={styles.options} accessibilityRole="radiogroup">
        {question.options.map((o) => (
          <OptionCard key={o.key} optionKey={o.key} label={l(o.text)} selected={selected === o.key} mark={done && (o.key === selected || o.grade === 100) ? markOf(o.grade) : null} onPress={done ? undefined : () => setSelected(o.key)} />
        ))}
      </View>
      {done && chosen ? (
        <>
          <Verdict grade={chosen.grade} />
          <Text style={styles.body}>{l(question.why)}</Text>
          <GradientButton label={nextLabel} onPress={onNext} />
        </>
      ) : (
        <GradientButton label={isAr ? 'تأكيد القرار' : 'Confirm decision'} disabled={!chosen} onPress={confirm} />
      )}
    </CoachCard>
  );
}

const SUMMARY = {
  beginner: { ar: 'لسه في الأول، وده طبيعي. ابدأ بالتدريبات اللي تحت وارجع بكرة.', en: 'You are at the start, and that is fine. Begin with the drills below and come back tomorrow.' },
  intermediate: { ar: 'فاهم الأساسيات. اللي ناقصك إنك تاخد القرار الصح تحت ضغط.', en: 'You know the basics. What is missing is the right decision under pressure.' },
  pro: { ar: 'قراراتك قوية. صلح نقطة أو اتنين وهتوصل للماستر.', en: 'Your decisions are strong. Fix a point or two and you reach Master.' },
  master: { ar: 'بتفكر زي لاعب فاهم البطل بجد. جربها في الرانك.', en: 'You think like someone who truly knows this hero. Take it to Ranked.' },
} as const;

function Result({ hero, submit, onAgain }: { hero: Hero; submit: ReturnType<typeof useSubmitTest>; onAgain: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const drillsDone = useDrillsDone();
  if (!submit.data) return <CoachCard><CoachSays>{isAr ? 'بحسب مستواك...' : 'Working out your level...'}</CoachSays></CoachCard>;
  const { result, saved } = submit.data;
  const color = LEVEL_COLORS[result.level];
  const plan = getMasteryPlan(hero.id);
  const done = new Set(drillsDone.data?.[hero.id] ?? []);
  // Drills for the weak points, not finished ones first, easiest first.
  const drills = (plan?.drills ?? [])
    .filter((d) => result.weak.includes(d.focus))
    .sort((a, b) => Number(done.has(a.id)) - Number(done.has(b.id)) || result.weak.indexOf(a.focus) - result.weak.indexOf(b.focus) || MASTERY_LEVELS.indexOf(a.level) - MASTERY_LEVELS.indexOf(b.level))
    .slice(0, 3);
  const openPlan = () => router.push({ pathname: '/hero/[id]', params: { id: hero.id, section: 'mastery' } });
  return (
    <View style={styles.stack}>
      <CoachCard>
        <View style={styles.center}>
          <HeroAvatar hero={hero} size={84} ringColor={color} />
          <Text style={styles.muted}>{isAr ? `مستواك في ${l(hero.name)}` : `Your ${l(hero.name)} level`}</Text>
          <Text style={[styles.level, { color }]}>{MASTERY_LEVEL_LABELS[result.level][locale]}</Text>
          <Text numeric style={styles.score}>{`${result.score}%`}</Text>
          <PrizeLine saved={saved} test />
        </View>
        <CoachSays>{SUMMARY[result.level][locale]}</CoachSays>
      </CoachCard>
      {result.weak.length ? (
        <CoachCard>
          <Text style={styles.heading}>{isAr ? 'نقاط ضعفك، وتتدرب على إيه' : 'Weak points, and what to train'}</Text>
          <View style={styles.wrap}>{result.weak.map((f) => <View key={f} style={styles.weak}><Text style={styles.weakText}>{FOCUS_NAMES[f][locale]}</Text></View>)}</View>
          {drills.length
            ? drills.map((d) => (
                <View key={d.id} style={styles.drill}>
                  <Text style={styles.drillTitle}>{l(d.title)}{done.has(d.id) ? (isAr ? '  (خلصته، راجعه)' : '  (done, review it)') : ''}</Text>
                  <Text style={styles.body}>{l(d.how)}</Text>
                  <Text style={styles.goal}>{`${isAr ? 'الهدف' : 'Goal'}: ${l(d.goal)}`}</Text>
                </View>
              ))
            : result.weak.slice(0, 3).map((f) => (
                <View key={f} style={styles.drill}>
                  <Text style={styles.drillTitle}>{FOCUS_NAMES[f][locale]}</Text>
                  <Text style={styles.body}>{FOCUS_ADVICE[f][locale]}</Text>
                </View>
              ))}
          {plan ? <GradientButton label={isAr ? 'افتح خطة الاحتراف' : 'Open the mastery plan'} onPress={openPlan} /> : <GradientButton label={isAr ? 'اتدرب على مواقف الخريطة' : 'Practise map situations'} onPress={() => router.push('/coach')} />}
        </CoachCard>
      ) : null}
      <GradientButton label={isAr ? 'جرّب تاني' : 'Try again'} variant="ghost" onPress={onAgain} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  center: { alignItems: 'center', gap: spacing.xs },
  options: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { flex: 1, height: 6, borderRadius: 3, backgroundColor: tactical.steel },
  dotDone: { backgroundColor: colors.goldHighlight },
  dotNow: { backgroundColor: '#A78BFA' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  body: { color: colors.text, fontSize: fontSize.sm, lineHeight: 23, textAlign: 'left' },
  heading: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  level: { fontSize: 32, lineHeight: 46, fontWeight: fontWeight.black },
  score: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  weak: { borderWidth: 1, borderColor: `${colors.danger}88`, backgroundColor: `${colors.danger}1F`, borderRadius: 8, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  weakText: { color: '#FF9C9C', fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  drill: { gap: 2, padding: spacing.md, borderWidth: 1, borderColor: tactical.steel, borderRadius: 8, backgroundColor: tactical.gunmetalDeep },
  drillTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  goal: { color: colors.goldHighlight, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
});
