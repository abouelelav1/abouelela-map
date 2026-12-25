import type { Hero, Lane } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Ban, CircleAlert, CircleCheck, Plus, RotateCcw, Sparkles, Swords, TriangleAlert, X } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';

import { useRecordMission } from '@/hooks/useMissionPing';
import { HeroPickerSheet } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { CategoryTabs, EmptyState, ErrorState, HeroAvatar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { useAllCounters, useCurrentGameVersion, useHeroes } from '@/db';
import {
  DRAFT_LANES,
  MAX_BANS,
  TEAM_SIZE,
  analyzeDraft,
  type BanReason,
  type DraftReport,
  type PickReason,
  type Suggestion,
  type TeamAnalysis,
} from '@/domain/draft/engine';
import { SIMULATIONS, type SmartReport } from '@/domain/draft/brain';
import { BanReadingCard } from '@/features/draft/BanReadings';
import { useDraftBrain } from '@/features/draft/useDraftBrain';
import { useLocalized } from '@/hooks/useLocalized';
import { analytics } from '@/services/analytics';
import { useDraftStore, type DraftSide } from '@/stores/draftStore';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

type Tab = 'picks' | 'bans' | 'reads' | 'analysis';
const SIDE_COLORS: Record<DraftSide, string> = { allies: colors.primaryHover, enemies: colors.danger, bans: colors.textSecondary, enemyBans: colors.goldHighlight };

/** Draft Assistant: 5v5 + both teams' bans, explained suggestions from official stats, ban readings and team analysis. */
export default function DraftScreen() {
  const { t } = useTranslation();
  const heroes = useHeroes();
  const counters = useAllCounters();
  const version = useCurrentGameVersion();
  const draft = useDraftStore();
  const recordMission = useRecordMission();
  const [picker, setPicker] = useState<DraftSide | null>(null);
  const [tab, setTab] = useState<Tab>('picks');

  const heroById = useMemo(() => new Map((heroes.data ?? []).map((h) => [h.id, h])), [heroes.data]);
  const report = useMemo<DraftReport | null>(
    () =>
      heroes.data && counters.data
        ? analyzeDraft(heroes.data, counters.data, { allies: draft.allies, enemies: draft.enemies, bans: draft.bans, enemyBans: draft.enemyBans }, 6)
        : null,
    [heroes.data, counters.data, draft.allies, draft.enemies, draft.bans, draft.enemyBans],
  );
  const brain = useDraftBrain(heroes.data, counters.data, draft);
  const used = useMemo(() => new Set([...draft.allies, ...draft.enemies, ...draft.bans, ...draft.enemyBans]), [draft.allies, draft.enemies, draft.bans, draft.enemyBans]);

  const add = (side: DraftSide, heroId: string, fromSuggestion: boolean) => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(side === 'bans' || side === 'enemyBans' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium);
    draft.add(side, heroId);
    // The tenth pick finishes the draft.
    if ((side === 'allies' || side === 'enemies') && !used.has(heroId) && draft.allies.length + draft.enemies.length === TEAM_SIZE * 2 - 1) recordMission('complete_draft');
    analytics.track({ name: 'draft_hero_added', side, fromSuggestion });
  };
  const remove = (side: DraftSide, heroId: string) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    draft.remove(side, heroId);
  };

  const empty = used.size === 0;
  const smart = brain.report;
  // While the first slice is thinking, drop heroes that were just taken instead of flashing a skeleton.
  const picks = (smart?.picks ?? []).filter((s) => !used.has(s.heroId));
  const bans = (smart?.bans ?? []).filter((s) => !used.has(s.heroId));

  let body: ReactNode;
  if (heroes.isPending || counters.isPending) {
    body = <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />;
  } else if (heroes.isError || counters.isError || !report || !heroes.data?.length) {
    body = <ErrorState onRetry={() => [heroes, counters].forEach((q) => void q.refetch())} />;
  } else {
    body = (
      <>
        <TeamPanel side="allies" ids={draft.allies} size={TEAM_SIZE} heroById={heroById} onAdd={() => setPicker('allies')} onRemove={(id) => remove('allies', id)} />
        <TeamPanel side="enemies" ids={draft.enemies} size={TEAM_SIZE} heroById={heroById} onAdd={() => setPicker('enemies')} onRemove={(id) => remove('enemies', id)} />
        <TeamPanel side="bans" ids={draft.bans} size={MAX_BANS} heroById={heroById} onAdd={() => setPicker('bans')} onRemove={(id) => remove('bans', id)} compact />
        <TeamPanel side="enemyBans" ids={draft.enemyBans} size={MAX_BANS} heroById={heroById} onAdd={() => setPicker('enemyBans')} onRemove={(id) => remove('enemyBans', id)} compact />

        <CategoryTabs<Tab>
          tabs={[
            { value: 'picks', label: t('draft.tabs.picks') },
            { value: 'bans', label: t('draft.tabs.bans') },
            { value: 'reads', label: t('draft.tabs.reads') },
            { value: 'analysis', label: t('draft.tabs.analysis') },
          ]}
          value={tab}
          onChange={setTab}
        />

        {!smart ? (
          <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />
        ) : tab === 'picks' ? (
          draft.allies.length >= TEAM_SIZE ? (
            <Notice text={t('draft.teamFull')} />
          ) : (
            <>
              <Text style={styles.hint}>{t(empty ? 'draft.openersHint' : 'draft.estimateHint', { count: Math.min(smart.simulations, SIMULATIONS) })}</Text>
              {picks.map((s, i) => (
                <Animated.View key={s.heroId} entering={FadeInDown.delay(i * 40).duration(240)} layout={LinearTransition}>
                  <SuggestionCard suggestion={s} estimate={s.estimate} hero={heroById.get(s.heroId)} heroById={heroById} kind="pick" onApply={() => add('allies', s.heroId, true)} />
                </Animated.View>
              ))}
            </>
          )
        ) : tab === 'bans' ? (
          bans.length === 0 ? (
            <Notice text={t(draft.bans.length >= MAX_BANS ? 'draft.bansFull' : 'draft.noBans')} />
          ) : (
            bans.map((s, i) => (
              <Animated.View key={s.heroId} entering={FadeInDown.delay(i * 40).duration(240)} layout={LinearTransition}>
                <SuggestionCard suggestion={s} estimate={null} hero={heroById.get(s.heroId)} heroById={heroById} kind="ban" onApply={() => add('bans', s.heroId, true)} />
              </Animated.View>
            ))
          )
        ) : tab === 'reads' ? (
          smart.readings.length === 0 ? (
            <EmptyState icon="help-circle-outline" title={t('draft.readsEmptyTitle')} message={t('draft.readsEmptyBody')} />
          ) : (
            smart.readings.map((r) => <BanReadingCard key={r.heroId} reading={r} heroById={heroById} onPick={(id) => add('allies', id, true)} />)
          )
        ) : (
          <Analysis report={report} smart={smart} heroById={heroById} allyCount={draft.allies.length} />
        )}

        <Text style={styles.disclaimer}>{t('draft.disclaimer', { version: version.data?.id ?? '—', date: brain.syncedAt.slice(0, 10) })}</Text>
      </>
    );
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader
            title={t('draft.title')}
            subtitle={t('draft.subtitle')}
            accessory={
              !empty ? (
                <Pressable
                  onPress={() => {
                    draft.reset();
                    analytics.track({ name: 'draft_reset' });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('draft.reset')}
                  style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
                >
                  <RotateCcw size={16} color={colors.text} />
                </Pressable>
              ) : undefined
            }
          />
          {body}
        </ScrollView>
      </SafeAreaView>
      <HeroPickerSheet
        visible={picker !== null}
        title={picker ? t(`draft.pickFor.${picker}`) : ''}
        disabledIds={used}
        onClose={() => setPicker(null)}
        onSelect={(hero) => picker && add(picker, hero.id, false)}
      />
    </GradientBackground>
  );
}

// ---------------------------------------------------------------------------------------

function TeamPanel({
  side,
  ids,
  size,
  heroById,
  onAdd,
  onRemove,
  compact,
}: {
  side: DraftSide;
  ids: string[];
  size: number;
  heroById: Map<string, Hero>;
  onAdd: () => void;
  onRemove: (id: string) => void;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const l = useLocalized();
  const color = SIDE_COLORS[side];
  const avatar = compact ? 38 : 52;
  const isBan = side === 'bans' || side === 'enemyBans';
  return (
    <GradientCard contentStyle={styles.panel}>
      <View style={styles.panelHead}>
        <View style={[styles.sideDot, { backgroundColor: color }]} />
        <Text style={styles.panelTitle}>{t(`draft.${side}`)}</Text>
        <Text numeric style={styles.panelCount}>
          {ids.length}/{size}
        </Text>
      </View>
      <View style={[styles.slots, compact && styles.slotsCompact]}>
        {Array.from({ length: size }, (_, i) => {
          const hero = ids[i] ? heroById.get(ids[i]!) : undefined;
          if (hero) {
            return (
              <Animated.View key={hero.id} entering={FadeIn.duration(200)} style={[styles.slot, compact && styles.slotCompact]}>
                <Pressable onPress={() => onRemove(hero.id)} accessibilityRole="button" accessibilityLabel={t('draft.removeHero', { name: l(hero.name) })} style={styles.slotInner}>
                  <View style={isBan ? styles.banned : undefined}>
                    <HeroAvatar hero={hero} size={avatar} ringColor={color} glow={!compact} />
                  </View>
                  <View style={[styles.removeBadge, { backgroundColor: side === 'allies' ? colors.primary : colors.danger }]}>
                    <X size={9} color={colors.text} />
                  </View>
                  {!compact ? (
                    <Text style={styles.slotName} numberOfLines={1}>
                      {l(hero.name)}
                    </Text>
                  ) : null}
                </Pressable>
              </Animated.View>
            );
          }
          const isNext = i === ids.length;
          return (
            <View key={`empty-${i}`} style={[styles.slot, compact && styles.slotCompact]}>
              <Pressable
                onPress={onAdd}
                disabled={!isNext}
                accessibilityElementsHidden={!isNext}
                importantForAccessibility={isNext ? 'auto' : 'no-hide-descendants'}
                accessibilityRole="button"
                accessibilityLabel={t('draft.addHero')}
                style={({ pressed }) => [
                  styles.emptySlot,
                  { width: avatar, height: avatar, borderRadius: avatar / 2, borderColor: isNext ? color : colors.border },
                  pressed && styles.pressed,
                ]}
              >
                {isNext ? isBan ? <Ban size={compact ? 14 : 18} color={color} /> : <Plus size={18} color={color} /> : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </GradientCard>
  );
}

function SuggestionCard({
  suggestion,
  estimate,
  hero,
  heroById,
  kind,
  onApply,
}: {
  suggestion: Suggestion<PickReason | BanReason>;
  /** Estimated chance with this pick (0–100); bans have none and show their rank score. */
  estimate: number | null;
  hero: Hero | undefined;
  heroById: Map<string, Hero>;
  kind: 'pick' | 'ban';
  onApply: () => void;
}) {
  const { t } = useTranslation();
  const l = useLocalized();
  if (!hero) return null;
  const name = (id: string) => (heroById.get(id) ? l(heroById.get(id)!.name) : id);
  return (
    <GradientCard contentStyle={styles.suggestion}>
      <View style={styles.suggestionHead}>
        <Pressable onPress={() => router.push({ pathname: '/hero/[id]', params: { id: hero.id } })} accessibilityRole="link">
          <HeroAvatar hero={hero} size={48} showRoleBadge />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.heroName}>{l(hero.name)}</Text>
          <View style={styles.scoreTrack}>
            <LinearGradient
              colors={kind === 'ban' ? ['#EF4444', '#F59E0B'] : gradients.gold}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.scoreFill, { width: `${Math.max(6, suggestion.score)}%` }]}
            />
          </View>
        </View>
        <Text numeric style={styles.score}>
          {estimate === null ? suggestion.score : `${estimate.toFixed(1)}%`}
        </Text>
        <Pressable
          onPress={onApply}
          accessibilityRole="button"
          accessibilityLabel={`${kind === 'ban' ? t('draft.ban') : t('draft.pick')} ${l(hero.name)}`}
          style={({ pressed }) => [styles.apply, kind === 'ban' && styles.applyBan, pressed && styles.pressed]}
        >
          {kind === 'ban' ? <Ban size={14} color={colors.text} /> : <Swords size={14} color={colors.background} />}
          <Text style={[styles.applyText, kind === 'ban' && { color: colors.text }]}>{kind === 'ban' ? t('draft.ban') : t('draft.pick')}</Text>
        </Pressable>
      </View>
      <View style={styles.reasons}>
        {suggestion.reasons.slice(0, 4).map((reason, i) => (
          <ReasonLine key={i} reason={reason} name={name} />
        ))}
      </View>
    </GradientCard>
  );
}

function ReasonLine({ reason, name }: { reason: PickReason | BanReason; name: (id: string) => string }) {
  const { t } = useTranslation();
  let text: string;
  let tone: 'good' | 'bad' | 'gold';
  switch (reason.kind) {
    case 'counters':
      text = t('draft.reasons.counters', { hero: name(reason.heroId), value: reason.effectiveness });
      tone = 'good';
      break;
    case 'countered_by':
      text = t('draft.reasons.countered_by', { hero: name(reason.heroId), value: reason.effectiveness });
      tone = 'bad';
      break;
    case 'fills_lane':
      text = t('draft.reasons.fills_lane', { lane: t(`lanes.${reason.lane}`) });
      tone = 'good';
      break;
    case 'fixes':
      text = t('draft.reasons.fixes', { weakness: t(`draft.weakness.${reason.weakness}`) });
      tone = 'good';
      break;
    case 'lane_taken':
      text = t('draft.reasons.lane_taken');
      tone = 'bad';
      break;
    case 'meta':
      text = t('draft.reasons.meta', { tier: reason.tier });
      tone = 'gold';
      break;
    case 'threatens':
      text = t('draft.reasons.threatens', { hero: name(reason.heroId), value: reason.effectiveness });
      tone = 'bad';
      break;
    case 'enemy_needs_lane':
      text = t('draft.reasons.enemy_needs_lane', { lane: t(`lanes.${reason.lane}`) });
      tone = 'gold';
      break;
    case 'strong_against':
    case 'synergy':
      text = t(`draft.reasons.${reason.kind}`, { hero: name(reason.heroId), points: reason.points.toFixed(1) });
      tone = 'good';
      break;
    case 'weak_against':
    case 'hurts':
    case 'combo':
      text = t(`draft.reasons.${reason.kind}`, { hero: name(reason.heroId), points: reason.points.toFixed(1) });
      tone = 'bad';
      break;
    case 'win_rate':
    case 'contested':
    case 'rare':
      text = t(`draft.reasons.${reason.kind}`, { rate: (reason.rate * 100).toFixed(reason.kind === 'contested' ? 0 : 1) });
      tone = 'gold';
      break;
  }
  const color = tone === 'good' ? colors.success : tone === 'bad' ? colors.danger : colors.goldHighlight;
  const Icon = tone === 'good' ? CircleCheck : tone === 'bad' ? TriangleAlert : Sparkles;
  return (
    <View style={styles.reason}>
      <Icon size={13} color={color} />
      <Text style={styles.reasonText}>{text}</Text>
    </View>
  );
}

function Analysis({ report, smart, heroById, allyCount }: { report: DraftReport; smart: SmartReport; heroById: Map<string, Hero>; allyCount: number }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const name = (id: string) => (heroById.get(id) ? l(heroById.get(id)!.name) : id);
  // Win-rate points above or below even.
  const adv = smart.estimate - 50;
  const advLabel = adv > 1 ? t('draft.favoured') : adv < -1 ? t('draft.behind') : t('draft.even');
  const advColor = adv > 1 ? colors.success : adv < -1 ? colors.danger : colors.goldHighlight;

  return (
    <View style={styles.analysis}>
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.blockTitle}>{t('draft.advantage')}</Text>
        <View style={styles.meter}>
          <View style={styles.meterMid} />
          <View
            style={[
              styles.meterFill,
              { backgroundColor: advColor, width: `${Math.min(50, Math.abs(adv) * 2.5)}%` },
              adv >= 0 ? { start: '50%' } : { end: '50%' },
            ]}
          />
        </View>
        <View style={styles.rowBetween}>
          <Text style={[styles.advLabel, { color: advColor }]}>{advLabel}</Text>
          <Text numeric style={[styles.advValue, { color: advColor }]}>
            {`${smart.estimate}%`}
          </Text>
        </View>
        <Text style={styles.hint}>{t('draft.advantageHint')}</Text>
      </GradientCard>

      <TeamBlock title={t('draft.allies')} analysis={report.allies} count={allyCount} name={name} />

      {report.matchups.length > 0 ? (
        <GradientCard contentStyle={styles.block}>
          <Text style={styles.blockTitle}>{t('draft.matchups')}</Text>
          {report.matchups.slice(0, 6).map((m) => (
            <View key={`${m.allyId}-${m.enemyId}`} style={styles.reason}>
              {m.effectiveness > 0 ? <CircleCheck size={13} color={colors.success} /> : <CircleAlert size={13} color={colors.danger} />}
              <Text style={styles.reasonText}>
                {t(m.effectiveness > 0 ? 'draft.counters' : 'draft.counteredBy', { ally: name(m.allyId), enemy: name(m.enemyId) })}
              </Text>
              <Text numeric style={[styles.matchValue, { color: m.effectiveness > 0 ? colors.success : colors.danger }]}>
                {Math.abs(m.effectiveness)}%
              </Text>
            </View>
          ))}
        </GradientCard>
      ) : null}

      {report.enemies.weaknesses.length > 0 ? (
        <GradientCard contentStyle={styles.block}>
          <Text style={styles.blockTitle}>{t('draft.enemyWeaknesses')}</Text>
          <View style={styles.tags}>
            {report.enemies.weaknesses.map((w) => (
              <Tag key={w} label={t(`draft.weakness.${w}`)} color={colors.goldHighlight} />
            ))}
          </View>
        </GradientCard>
      ) : null}
    </View>
  );
}

function TeamBlock({ title, analysis, count, name }: { title: string; analysis: TeamAnalysis; count: number; name: (id: string) => string }) {
  const { t } = useTranslation();
  return (
    <GradientCard contentStyle={styles.block}>
      <Text style={styles.blockTitle}>{t('draft.lanes')}</Text>
      <View style={styles.lanes}>
        {DRAFT_LANES.map((lane: Lane) => {
          const id = analysis.lanes[lane];
          return (
            <View key={lane} style={[styles.lane, id ? styles.laneFilled : styles.laneOpen]}>
              <Text style={styles.laneName}>{t(`lanes.${lane}`)}</Text>
              <Text style={[styles.laneHero, !id && { color: colors.textSecondary }]} numberOfLines={1}>
                {id ? name(id) : t('draft.openLane')}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.hint}>{t('draft.damage', analysis.damage)}</Text>

      <Text style={styles.blockTitle}>{`${title} · ${t('draft.weaknesses')}`}</Text>
      {count < 2 ? (
        <Text style={styles.hint}>{t('draft.needMore')}</Text>
      ) : analysis.weaknesses.length === 0 ? (
        <Text style={styles.hint}>{t('draft.noWeaknesses')}</Text>
      ) : (
        <View style={styles.tags}>
          {analysis.weaknesses.map((w) => (
            <Tag key={w} label={t(`draft.weakness.${w}`)} color={colors.danger} />
          ))}
        </View>
      )}
      {analysis.strengths.length > 0 ? (
        <>
          <Text style={styles.blockTitle}>{t('draft.strengths')}</Text>
          <View style={styles.tags}>
            {analysis.strengths.map((s) => (
              <Tag key={s} label={t(`draft.strength.${s}`)} color={colors.success} />
            ))}
          </View>
        </>
      ) : null}
    </GradientCard>
  );
}

const Tag = ({ label, color }: { label: string; color: string }) => (
  <View style={[styles.tag, { borderColor: `${color}88`, backgroundColor: `${color}1F` }]}>
    <Text style={[styles.tagText, { color }]}>{label}</Text>
  </View>
);

const Notice = ({ text }: { text: string }) => (
  <GradientCard contentStyle={styles.block}>
    <Text style={styles.hint}>{text}</Text>
  </GradientCard>
);

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  pressed: { opacity: 0.8 },
  flex: { flex: 1, gap: 6 },
  reset: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.border },
  panel: { padding: spacing.md, gap: spacing.sm },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sideDot: { width: 8, height: 8, borderRadius: 4 },
  panelTitle: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  panelCount: { color: colors.textSecondary, fontSize: fontSize.sm },
  slots: { flexDirection: 'row', justifyContent: 'space-between' },
  slotsCompact: { flexWrap: 'wrap', rowGap: spacing.sm },
  slot: { width: '19%', alignItems: 'center' },
  slotCompact: { width: '19%' },
  slotInner: { alignItems: 'center', gap: 2 },
  banned: { opacity: 0.45 },
  removeBadge: { position: 'absolute', top: -2, end: 2, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  slotName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, maxWidth: 64, textAlign: 'center' },
  emptySlot: { borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.02)' },
  suggestion: { padding: spacing.md, gap: spacing.sm },
  suggestionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  scoreTrack: { height: 6, borderRadius: 3, backgroundColor: colors.chip, overflow: 'hidden' },
  scoreFill: { height: 6, borderRadius: 3 },
  score: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.bold, minWidth: 34, textAlign: 'center' },
  apply: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, minHeight: 36, borderRadius: radius.md, backgroundColor: colors.goldHighlight },
  applyBan: { backgroundColor: 'rgba(239,68,68,0.85)' },
  applyText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  reasons: { gap: 4 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  reasonText: { flex: 1, color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  matchValue: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  analysis: { gap: spacing.md },
  block: { padding: spacing.lg, gap: spacing.sm },
  blockTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  meter: { height: 10, borderRadius: 5, backgroundColor: colors.chip, overflow: 'hidden', position: 'relative' },
  meterMid: { position: 'absolute', start: '50%', top: 0, bottom: 0, width: 2, backgroundColor: colors.border },
  meterFill: { position: 'absolute', top: 0, bottom: 0 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  advLabel: { fontSize: fontSize.md, fontWeight: fontWeight.bold },
  advValue: { fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  lanes: { flexDirection: 'row', gap: spacing.xs },
  lane: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: spacing.xs, alignItems: 'center', gap: 2 },
  laneFilled: { borderColor: 'rgba(16,185,129,0.5)', backgroundColor: 'rgba(16,185,129,0.08)' },
  laneOpen: { borderColor: colors.border, borderStyle: 'dashed' },
  laneName: { color: colors.textSecondary, fontSize: 10, fontWeight: fontWeight.bold },
  laneHero: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  disclaimer: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center', marginTop: spacing.sm },
});
