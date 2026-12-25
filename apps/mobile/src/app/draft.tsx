import type { Hero, Lane } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { Ban, Plus, RotateCcw, X } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useRecordMission } from '@/hooks/useMissionPing';
import { HeroPickerSheet } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { CategoryTabs, EmptyState, ErrorState, HeroAvatar, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { useCurrentPatch } from '@/hooks/useCurrentPatch';
import { useAllCounters, useHeroes } from '@/db';
import {
  DRAFT_LANES,
  MAX_BANS,
  TEAM_SIZE,
  analyzeDraft,
  type DraftReport,
} from '@/domain/draft/engine';
import { readDraft, type TacticalReport } from '@/domain/draft/tactics';
import { BanReadingCard } from '@/features/draft/BanReadings';
import { NEED_NAMES } from '@/features/draft/tacticsText';
import { TacticalPickCard } from '@/features/draft/TacticalPickCard';
import { TeamReads } from '@/features/draft/TeamReads';
import { useDraftBrain } from '@/features/draft/useDraftBrain';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { analytics } from '@/services/analytics';
import { useDraftStore, type DraftSide } from '@/stores/draftStore';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

type Tab = 'picks' | 'bans' | 'reads' | 'analysis';
const SIDE_COLORS: Record<DraftSide, string> = { allies: colors.primaryHover, enemies: colors.danger, bans: colors.textSecondary, enemyBans: colors.goldHighlight };

/** Draft Assistant: 5v5 + both teams' bans, explained suggestions from official stats, ban readings and team analysis. */
export default function DraftScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const heroes = useHeroes();
  const counters = useAllCounters();
  const patch = useCurrentPatch();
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
  const tactics = useMemo<TacticalReport | null>(
    () => (brain.meta ? readDraft(brain.meta, { allies: draft.allies, enemies: draft.enemies, bans: draft.bans, enemyBans: draft.enemyBans }) : null),
    [brain.meta, draft.allies, draft.enemies, draft.bans, draft.enemyBans],
  );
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

  let body: ReactNode;
  if (heroes.isPending || counters.isPending) {
    body = <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />;
  } else if (heroes.isError || counters.isError || !report || !tactics || !heroes.data?.length) {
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

        {tab === 'picks' ? (
          draft.allies.length >= TEAM_SIZE ? (
            <Notice text={t('draft.teamFull')} />
          ) : (
            <>
              <Text style={styles.hint}>{empty ? t('draft.openersHint') : t('draft.tacticsHint')}</Text>
              {tactics.ours.needs.length ? (
                <View style={styles.tags}>
                  <Text style={styles.blockTitle}>{t('draft.needs')}</Text>
                  {tactics.ours.needs.slice(0, 4).map((n) => <Tag key={n} label={NEED_NAMES[n][locale]} color={colors.goldHighlight} />)}
                </View>
              ) : null}
              <Text style={styles.fitNote}>{locale === 'ar' ? 'نسبة التوافق تقديرنا لمدى فايدة البطل لتشكيلتك دلوقتي، مش نسبة فوز.' : 'Fit is our estimate of how much a hero helps your lineup now. It is not a win rate.'}</Text>
              {tactics.picks.map((p, i) => (
                <Animated.View key={p.heroId} entering={FadeInDown.delay(i * 40).duration(240)} layout={LinearTransition}>
                  <TacticalPickCard pick={p} hero={heroById.get(p.heroId)} heroById={heroById} kind="pick" onApply={() => add('allies', p.heroId, true)} />
                </Animated.View>
              ))}
            </>
          )
        ) : tab === 'bans' ? (
          tactics.bans.length === 0 ? (
            <Notice text={t(draft.bans.length >= MAX_BANS ? 'draft.bansFull' : 'draft.noBans')} />
          ) : (
            tactics.bans.map((p, i) => (
              <Animated.View key={p.heroId} entering={FadeInDown.delay(i * 40).duration(240)} layout={LinearTransition}>
                <TacticalPickCard pick={p} hero={heroById.get(p.heroId)} heroById={heroById} kind="ban" onApply={() => add('bans', p.heroId, true)} />
              </Animated.View>
            ))
          )
        ) : tab === 'reads' ? (
          !smart ? (
            <SkeletonList count={2} variant="detail" accessibilityLabel={t('common.loading')} />
          ) : smart.readings.length === 0 ? (
            <EmptyState icon="help-circle-outline" title={t('draft.readsEmptyTitle')} message={t('draft.readsEmptyBody')} />
          ) : (
            smart.readings.map((r) => <BanReadingCard key={r.heroId} reading={r} heroById={heroById} onPick={(id) => add('allies', id, true)} />)
          )
        ) : (
          <Analysis report={report} tactics={tactics} estimate={smart && draft.allies.length + draft.enemies.length > 0 ? smart.estimate : null} heroById={heroById} />
        )}

        <Text style={styles.disclaimer}>{t('draft.disclaimer', { version: patch, date: brain.syncedAt.slice(0, 10) })}</Text>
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

function Analysis({ report, tactics, estimate, heroById }: { report: DraftReport; tactics: TacticalReport; estimate: number | null; heroById: Map<string, Hero> }) {
  const { t } = useTranslation();
  const l = useLocalized();
  return (
    <View style={styles.analysis}>
      <TeamReads report={tactics} heroById={heroById} />
      <GradientCard contentStyle={styles.block}>
        <Text style={styles.blockTitle}>{t('draft.lanes')}</Text>
        <View style={styles.lanes}>
          {DRAFT_LANES.map((lane: Lane) => {
            const hero = heroById.get(report.allies.lanes[lane] ?? '');
            return (
              <View key={lane} style={[styles.lane, hero ? styles.laneFilled : styles.laneOpen]}>
                <Text style={styles.laneName}>{t(`lanes.${lane}`)}</Text>
                <Text style={[styles.laneHero, !hero && { color: colors.textSecondary }]} numberOfLines={1}>
                  {hero ? l(hero.name) : t('draft.openLane')}
                </Text>
              </View>
            );
          })}
        </View>
      </GradientCard>
      {estimate !== null ? <Text style={styles.hint}>{t('draft.estimateNote', { value: estimate })}</Text> : null}
    </View>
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
  fitNote: { color: colors.textSecondary, fontSize: 12, textAlign: 'left' },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  pressed: { opacity: 0.8 },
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
  analysis: { gap: spacing.md },
  block: { padding: spacing.lg, gap: spacing.sm },
  blockTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  lanes: { flexDirection: 'row', gap: spacing.xs },
  lane: { flex: 1, borderRadius: radius.md, borderWidth: 1, padding: spacing.xs, alignItems: 'center', gap: 2 },
  laneFilled: { borderColor: 'rgba(16,185,129,0.5)', backgroundColor: 'rgba(16,185,129,0.08)' },
  laneOpen: { borderColor: colors.border, borderStyle: 'dashed' },
  laneName: { color: colors.textSecondary, fontSize: 10, fontWeight: fontWeight.bold },
  laneHero: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  tag: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  tagText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  disclaimer: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center', marginTop: spacing.sm },
});
