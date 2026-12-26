import {
  MASTERY_LEVEL_LABELS, MASTERY_LEVELS, MASTERY_PHASES, masteryProgress, PHASE_MINUTES, PLAYSTYLE_LABELS,
  type ComboStep, type DrillFocus, type DrillMode, type GamePhase, type Hero, type HeroMastery, type LocalizedText, type MasteryCombo, type MasteryDrill, type MasteryLevel,
} from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronLeft, ChevronRight, Sword, TriangleAlert } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { gameAsset, skillAsset } from '@/assets';
import { ErrorState, HeroAvatar, SkeletonCard } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { useBattleSpells, useCountersFor, useHeroesByIds, useHeroSkills } from '@/db';
import { Card } from '@/features/hero/Card';
import { HeroTestButton } from '@/features/coach/HeroLevels';
import { HeroLessons } from '@/features/coach/MatchLessons';
import { SLOT_COLORS, SLOT_SHORT } from '@/features/hero/skillVisuals';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { getMasteryPlan, masteryHeroIds } from '@/repositories/masteryRepository';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { useDrillsDone, useSetDrill } from './hooks';

type Pair = readonly [ar: string, en: string];
const PHASE_COLORS: Record<GamePhase, string> = { early: colors.success, mid: colors.goldHighlight, late: '#A855F7' };
const PHASE_NAMES: Record<GamePhase, Pair> = { early: ['أول الجيم', 'Early game'], mid: ['نص الجيم', 'Mid game'], late: ['آخر الجيم', 'Late game'] };
const LEVEL_COLORS: Record<MasteryLevel, string> = { beginner: colors.success, intermediate: '#38BDF8', pro: '#A855F7', master: colors.goldHighlight };
const MODES: Record<DrillMode, Pair> = { practice: ['وضع التدريب', 'Practice'], classic: ['Classic', 'Classic'], ranked: ['Ranked', 'Ranked'], replay: ['مشاهدة إعادة', 'Replay'] };
const FOCUS: Record<DrillFocus, Pair> = { combo: ['كومبو', 'Combo'], timing: ['توقيت', 'Timing'], map: ['قراءة خريطة', 'Map'], farm: ['فارم', 'Farm'], positioning: ['تمركز', 'Positioning'] };

/** The hero's mastery plan; heroes without one point to those that have it. */
export function MasteryTab({ hero, onOpenHero }: { hero: Hero; onOpenHero: (id: string) => void }) {
  const plan = getMasteryPlan(hero.id);
  return (
    <View style={styles.stack}>
      {plan ? <Plan key={hero.id} hero={hero} plan={plan} /> : <NoPlan hero={hero} onOpenHero={onOpenHero} />}
      <HeroLessons hero={hero} />
    </View>
  );
}

function Plan({ hero, plan }: { hero: Hero; plan: HeroMastery }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const pick = (p: Pair) => p[isAr ? 0 : 1];
  const l = useLocalized();
  const { t } = useTranslation();
  const drills = useDrillsDone();
  const setDrill = useSetDrill(hero.id);
  const { tactical: tac } = plan;

  if (drills.isPending) return <SkeletonCard variant="detail" />;
  if (drills.isError) return <ErrorState onRetry={() => void drills.refetch()} />;
  const done = new Set(drills.data[hero.id] ?? []);
  const progress = masteryProgress(plan.drills, done);
  const color = LEVEL_COLORS[progress.level];
  const toggle = (drill: MasteryDrill) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setDrill.mutate({ drillId: drill.id, done: !done.has(drill.id) });
  };

  return (
    <View style={styles.stack}>
      <ChamferBox corners={tactical.goldBright} cut={14} style={styles.top}>
        <View style={styles.between}>
          <View style={styles.flex}>
            <Text style={styles.muted}>{progress.complete ? (isAr ? 'خلصت كل التدريبات' : 'Every drill is done') : isAr ? 'شغال على مستوى' : 'Working on'}</Text>
            <Text style={[styles.level, { color }]}>{MASTERY_LEVEL_LABELS[progress.level][locale]}</Text>
          </View>
          <Text numeric style={styles.percent}>{`${progress.percent}%`}</Text>
        </View>
        <View style={styles.track} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: progress.total, now: progress.done }} accessibilityLabel={isAr ? `خلصت ${progress.done} من ${progress.total} تدريب` : `${progress.done} of ${progress.total} drills done`}>
          <LinearGradient colors={['#7C3AED', colors.goldHighlight]} start={{ x: isRTL() ? 1 : 0, y: 0 }} end={{ x: isRTL() ? 0 : 1, y: 0 }} style={[styles.fill, { width: `${progress.percent}%` }]} />
        </View>
        <Text style={styles.muted}>{isAr ? `${progress.done} من ${progress.total} تدريب` : `${progress.done} of ${progress.total} drills`}</Text>
        <HeroTestButton hero={hero} />
      </ChamferBox>

      <Card title={isAr ? 'الهوية التكتيكية' : 'Tactical profile'}>
        <Text style={styles.body}>{l(tac.summary)}</Text>
        <View style={styles.wrap}>
          <Tag text={`${t(`roles.${tac.role}`)} • ${t(`lanes.${tac.lane}`)}`} />
          {tac.playstyles.map((p) => <Tag key={p} text={PLAYSTYLE_LABELS[p][locale]} gold />)}
        </View>
        <Text style={styles.sub}>{isAr ? 'قوتك في كل مرحلة' : 'Your power in each phase'}</Text>
        {MASTERY_PHASES.map((phase) => {
          const spike = tac.spikes[phase];
          return (
            <View key={phase} style={styles.gap}>
              <View style={styles.between}>
                <Text style={[styles.strong, { color: PHASE_COLORS[phase] }]}>{pick(PHASE_NAMES[phase])}</Text>
                <View style={styles.pips} accessible accessibilityLabel={isAr ? `القوة ${spike.power} من 5` : `Power ${spike.power} of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => <View key={n} style={[styles.pip, n <= spike.power && { backgroundColor: PHASE_COLORS[phase], borderColor: PHASE_COLORS[phase] }]} />)}
                </View>
              </View>
              <Text style={styles.muted}>{l(spike.note)}</Text>
            </View>
          );
        })}
        <Text style={styles.sub}>{isAr ? 'خد بالك من' : 'Watch out for'}</Text>
        {tac.weaknesses.map((w) => (
          <View key={w.en} style={styles.bullet}>
            <TriangleAlert size={15} color={colors.danger} style={styles.bulletIcon} />
            <Text style={[styles.body, styles.flex]}>{l(w)}</Text>
          </View>
        ))}
      </Card>

      <GameplanCard plan={plan} />

      <Card title={isAr ? 'الكومبوهات' : 'Combos'}>
        {plan.combos.map((c) => <Combo key={c.id} combo={c} heroId={hero.id} />)}
      </Card>

      <Card title={isAr ? 'برنامج التدريب' : 'Training programme'}>
        <Text style={styles.muted}>{isAr ? 'علّم على التدريب لما توصل للهدف بتاعه. تقدمك محفوظ على الموبايل ده.' : 'Tick a drill when you reach its goal. Progress is saved on this phone.'}</Text>
        {MASTERY_LEVELS.map((level) => {
          const list = plan.drills.filter((d) => d.level === level);
          return (
            <View key={level} style={styles.group}>
              <View style={styles.between}>
                <Text style={[styles.strong, { color: LEVEL_COLORS[level] }]}>{MASTERY_LEVEL_LABELS[level][locale]}</Text>
                <Text numeric style={styles.muted}>{`${list.filter((d) => done.has(d.id)).length} / ${list.length}`}</Text>
              </View>
              {list.map((d) => <Drill key={d.id} drill={d} done={done.has(d.id)} tags={[pick(MODES[d.mode]), pick(FOCUS[d.focus])]} onToggle={() => toggle(d)} />)}
            </View>
          );
        })}
      </Card>

      <Card title={isAr ? 'طريقك للماستر' : 'Road to master'}>
        {plan.roadmap.map((step, i) => {
          const at = MASTERY_LEVELS.indexOf(step.level);
          const now = MASTERY_LEVELS.indexOf(progress.level);
          const passed = progress.complete || at < now;
          return (
            <View key={step.level} style={styles.road}>
              <View style={styles.rail}>
                <View style={[styles.node, { borderColor: LEVEL_COLORS[step.level] }, passed && { backgroundColor: LEVEL_COLORS[step.level] }]}>
                  {passed ? <Check size={14} color={tactical.gunmetalDeep} strokeWidth={3} /> : <Text numeric style={styles.nodeText}>{i + 1}</Text>}
                </View>
                {i < plan.roadmap.length - 1 ? <View style={styles.line} /> : null}
              </View>
              <View style={[styles.flex, styles.roadText]}>
                <Text style={[styles.strong, { color: LEVEL_COLORS[step.level] }]}>
                  {MASTERY_LEVEL_LABELS[step.level][locale]}
                  {!passed && at === now ? (isAr ? '  (إنت هنا)' : '  (you are here)') : ''}
                </Text>
                {step.skills.map((s) => <Text key={s.en} style={styles.body}>{`•  ${l(s)}`}</Text>)}
              </View>
            </View>
          );
        })}
      </Card>

      <DataSourceBadge source="editorial" gameVersionId={plan.gameVersionId} />
      <Text style={styles.source}>
        {isAr ? 'الخطة دي من تحرير MOBA PRO' : 'This plan is by MOBA PRO'}
        {plan.expertReviewed ? '' : isAr ? '. لسه ماتراجعتش من لاعب محترف.' : '. Not yet reviewed by a pro player.'}
      </Text>
    </View>
  );
}

function GameplanCard({ plan }: { plan: HeroMastery }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const [phase, setPhase] = useState<GamePhase>('early');
  const { early, mid, late } = plan.gameplan;
  const rows: Record<GamePhase, { title: Pair; text: LocalizedText }[]> = {
    early: [{ title: ['التمركز', 'Positioning'], text: early.positioning }, { title: ['الفارم', 'Farm'], text: early.farm }, { title: ['أول روتيشن', 'First rotation'], text: early.rotation }],
    mid: [{ title: ['الأهداف', 'Objectives'], text: mid.objectives }, { title: ['دورك في الفايت', 'Your job in fights'], text: mid.teamfight }],
    late: [{ title: ['الأولويات', 'Priorities'], text: late.priorities }, { title: ['بتكسب إزاي (Win Condition)', 'Win condition'], text: late.winCondition }],
  };
  return (
    <Card title={isAr ? 'خطة الجيم' : 'Game plan'}>
      <View style={styles.phases} accessibilityRole="tablist">
        {MASTERY_PHASES.map((p) => {
          const on = p === phase;
          return (
            <Pressable key={p} onPress={() => setPhase(p)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.phase, on && { borderColor: PHASE_COLORS[p], backgroundColor: `${PHASE_COLORS[p]}1F` }]}>
              <Text style={[styles.strong, styles.center, on && { color: PHASE_COLORS[p] }]} numberOfLines={1}>{PHASE_NAMES[p][isAr ? 0 : 1]}</Text>
              <Text style={[styles.small, styles.center]} numberOfLines={1} adjustsFontSizeToFit>{PHASE_MINUTES[p][locale]}</Text>
            </Pressable>
          );
        })}
      </View>
      {rows[phase].map((r) => (
        <View key={r.title[1]} style={styles.planRow}>
          <View style={[styles.planBar, { backgroundColor: PHASE_COLORS[phase] }]} />
          <View style={styles.flex}>
            <Text style={[styles.strong, { color: PHASE_COLORS[phase] }]}>{r.title[isAr ? 0 : 1]}</Text>
            <Text style={styles.body}>{l(r.text)}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

function Combo({ combo, heroId }: { combo: MasteryCombo; heroId: string }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const l = useLocalized();
  const Arrow = isRTL() ? ChevronLeft : ChevronRight;
  return (
    <View style={styles.combo}>
      <View style={styles.between}>
        <Text style={[styles.strong, styles.flex]}>{l(combo.name)}</Text>
        <Tag text={combo.level === 'advanced' ? (isAr ? 'متقدم' : 'Advanced') : isAr ? 'أساسي' : 'Basic'} gold={combo.level === 'advanced'} />
      </View>
      <View style={styles.steps}>
        {combo.steps.map((step, i) => (
          <Fragment key={i}>
            {i > 0 ? <Arrow size={14} color={colors.textSecondary} /> : null}
            <Step step={step} heroId={heroId} again={combo.steps[i - 1] === step && step !== 'basic'} />
          </Fragment>
        ))}
      </View>
      <Text style={styles.muted}>{l(combo.when)}</Text>
    </View>
  );
}

/** Skill, spell or basic attack in a combo. `again` marks the next press of the same skill. */
function Step({ step, heroId, again }: { step: ComboStep; heroId: string; again: boolean }) {
  const { locale } = useLocale();
  const skills = useHeroSkills(heroId);
  const spells = useBattleSpells();
  const l = useLocalized();
  const spell = step.startsWith('spell:') ? step.slice(6) : null;
  const slot = spell === null && step !== 'basic' ? (step as 's1' | 's2' | 's3' | 'ultimate') : null;
  const source = spell !== null ? gameAsset('spells', spell) : slot ? skillAsset(heroId, slot) : null;
  const color = slot ? SLOT_COLORS[slot] : spell !== null ? '#F43F5E' : colors.textSecondary;
  const again2 = locale === 'ar' ? 'تاني' : 'again';
  const short = slot ? SLOT_SHORT[slot] : spell !== null ? spell.charAt(0).toUpperCase() + spell.slice(1) : locale === 'ar' ? 'هجمة' : 'Basic';
  const skillName = slot ? skills.data?.find((s) => s.slot === slot)?.name : spell !== null ? spells.data?.find((s) => s.id === spell)?.name : null;
  return (
    <View style={styles.step} accessible accessibilityLabel={`${skillName ? l(skillName) : short}${again ? ` ${again2}` : ''}`}>
      <View style={[styles.stepIcon, { borderColor: color }]}>
        {source ? <Image source={source} style={styles.stepImage} contentFit="cover" accessible={false} /> : <Sword size={20} color={colors.text} />}
      </View>
      <Text style={[styles.stepText, { color }]} numberOfLines={1}>{again ? again2 : short}</Text>
    </View>
  );
}

function Drill({ drill, done, tags, onToggle }: { drill: MasteryDrill; done: boolean; tags: string[]; onToggle: () => void }) {
  const isAr = useLocale().locale === 'ar';
  const l = useLocalized();
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${l(drill.title)}. ${l(drill.how)} ${l(drill.goal)}`} style={({ pressed }) => [styles.drill, done && styles.drillDone, pressed && styles.pressed]}>
      <View style={[styles.box, done && styles.boxOn]}>{done ? <Check size={16} color={tactical.gunmetalDeep} strokeWidth={3} /> : null}</View>
      <View style={[styles.flex, styles.gap]}>
        <Text style={styles.strong}>{l(drill.title)}</Text>
        <Text style={styles.body}>{l(drill.how)}</Text>
        <Text style={styles.goal}>{isAr ? `الهدف: ${l(drill.goal)}` : `Goal: ${l(drill.goal)}`}</Text>
        <View style={styles.wrap}>{tags.map((tag) => <Tag key={tag} text={tag} />)}</View>
      </View>
    </Pressable>
  );
}

function Tag({ text, gold }: { text: string; gold?: boolean }) {
  return (
    <View style={[styles.tag, gold && styles.tagGold]}>
      <Text style={[styles.small, gold && styles.tagGoldText]}>{text}</Text>
    </View>
  );
}

function NoPlan({ hero, onOpenHero }: { hero: Hero; onOpenHero: (id: string) => void }) {
  const isAr = useLocale().locale === 'ar';
  const l = useLocalized();
  const Arrow = isRTL() ? ChevronLeft : ChevronRight;
  const ready = useHeroesByIds(masteryHeroIds);
  // The same role first: those plans teach the closest habits.
  const list = [...(ready.data ?? [])].sort((a, b) => Number(b.roles.some((r) => hero.roles.includes(r))) - Number(a.roles.some((r) => hero.roles.includes(r))));
  const threats = (useCountersFor(hero.id).data ?? []).slice(0, 5);
  return (
    <View style={styles.stack}>
      <Card title={isAr ? `خطة سريعة لـ ${hero.name.ar}` : `Quick plan for ${hero.name.en}`}>
        <Text style={styles.body}>{l(hero.overview)}</Text>
        {hero.phaseTips ? MASTERY_PHASES.map((phase) => (
          <View key={phase} style={styles.planRow}>
            <View style={[styles.planBar, { backgroundColor: PHASE_COLORS[phase] }]} />
            <View style={styles.flex}>
              <Text style={[styles.strong, { color: PHASE_COLORS[phase] }]}>{PHASE_NAMES[phase][isAr ? 0 : 1]}</Text>
              <Text style={styles.body}>{l(hero.phaseTips![phase])}</Text>
            </View>
          </View>
        )) : null}
        <HeroTestButton hero={hero} />
      </Card>
      {hero.combos.length > 0 ? (
        <Card title={isAr ? 'الكومبو' : 'Combo'}>
          {hero.combos.map((c, i) => (
            <View key={i} style={styles.gap}>
              <View style={styles.steps}>
                {c.sequence.map((step, n) => (
                  <Fragment key={n}>
                    {n > 0 ? <Arrow size={14} color={colors.textSecondary} /> : null}
                    <Step step={step as ComboStep} heroId={hero.id} again={c.sequence[n - 1] === step} />
                  </Fragment>
                ))}
              </View>
              <Text style={styles.muted}>{l(c.description)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      {threats.length > 0 ? (
        <Card title={isAr ? 'خد بالك من' : 'Watch out for'}>
          <View style={styles.heroes}>
            {threats.map(({ hero: h }) => (
              <Pressable key={h.id} onPress={() => onOpenHero(h.id)} accessibilityRole="link" accessibilityLabel={l(h.name)} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
                <HeroAvatar hero={h} size={52} glow={false} />
                <Text style={styles.heroName} numberOfLines={1}>{l(h.name)}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}
    <Card title={isAr ? 'خطط كاملة بتدريبات' : 'Full plans with drills'}>
      <Text style={styles.body}>{isAr ? `الخطة الكاملة لـ ${hero.name.ar} لسه بتتكتب. دي الجاهزة، والأقرب لدوره في الأول.` : `The full plan for ${hero.name.en} is still being written. These are ready, closest role first.`}</Text>
      <View style={styles.heroes}>
        {list.map((h) => (
          <Pressable key={h.id} onPress={() => onOpenHero(h.id)} accessibilityRole="link" accessibilityLabel={isAr ? `خطة ${h.name.ar}` : `${h.name.en} plan`} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
            <HeroAvatar hero={h} size={52} glow={false} />
            <Text style={styles.heroName} numberOfLines={1}>{l(h.name)}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
      <Text style={styles.source}>{isAr ? 'الخطة السريعة متجمعة من صفحة البطل والكاونترات في التطبيق.' : "The quick plan is put together from the app's hero page and counters."}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  flex: { flex: 1 },
  gap: { gap: spacing.xs },
  center: { textAlign: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  body: { color: colors.text, fontSize: fontSize.sm, lineHeight: 22, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  small: { color: colors.textSecondary, fontSize: 12 },
  strong: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  sub: { color: tactical.goldBright, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left', marginTop: spacing.xs },
  top: { padding: spacing.lg, gap: spacing.sm },
  level: { fontSize: fontSize.xxl, lineHeight: 36, fontWeight: fontWeight.black, textAlign: 'left' },
  percent: { color: colors.goldHighlight, fontSize: 32, lineHeight: 40, fontWeight: fontWeight.black },
  track: { height: 12, borderRadius: 6, backgroundColor: tactical.gunmetalDeep, borderWidth: 1, borderColor: tactical.steel, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 6 },
  pips: { flexDirection: 'row', gap: 4 },
  pip: { width: 20, height: 8, borderRadius: 2, borderWidth: 1, borderColor: tactical.steel },
  bullet: { flexDirection: 'row', gap: spacing.sm },
  bulletIcon: { marginTop: 4 },
  phases: { flexDirection: 'row', gap: spacing.xs },
  phase: { flex: 1, minHeight: 54, justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1, borderColor: colors.border, borderRadius: 6 },
  planRow: { flexDirection: 'row', gap: spacing.md },
  planBar: { width: 3, borderRadius: 2 },
  combo: { gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  steps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  step: { alignItems: 'center', width: 48, gap: 2 },
  stepIcon: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  stepImage: { width: '100%', height: '100%' },
  stepText: { fontSize: 12, fontWeight: fontWeight.bold },
  group: { gap: spacing.sm, marginTop: spacing.xs },
  drill: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: tactical.gunmetalDeep },
  drillDone: { borderColor: colors.success },
  box: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: tactical.steelLight, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.success, borderColor: colors.success },
  goal: { color: colors.goldHighlight, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.chip },
  tagGold: { borderColor: tactical.goldEdge, backgroundColor: colors.goldMuted },
  tagGoldText: { color: colors.goldHighlight, fontWeight: fontWeight.bold },
  road: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center' },
  node: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  nodeText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 4 },
  roadText: { paddingBottom: spacing.md, gap: 2 },
  source: { color: colors.textSecondary, fontSize: 12, textAlign: 'center' },
  heroes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hero: { width: 64, alignItems: 'center', gap: 2 },
  heroName: { color: colors.text, fontSize: 12, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
});
