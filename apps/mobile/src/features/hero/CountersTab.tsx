import type { Hero, HeroSkill, Item } from '@abouelela/shared';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { QuickViewTarget } from '@/components/QuickViewSheet';
import {
  DataSourceBadge,
  EffectivenessBar,
  EmptyState,
  ErrorState,
  HeroCard,
  ItemTile,
  SectionHeader,
  SkeletonList,
} from '@/components/ui';
import { useCountersFor, useItemsByIds, useSkillsByIds, useStrongAgainst, type CounterWithHero } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { cardStyles } from './Card';
import { Text } from '@/components/ui/AppText';

interface CountersTabProps {
  hero: Hero;
  onOpenHero: (id: string) => void;
  onQuickView: (target: QuickViewTarget) => void;
}

export function CountersTab({ hero, onOpenHero, onQuickView }: CountersTabProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const counteredBy = useCountersFor(hero.id);
  const strongAgainst = useStrongAgainst(hero.id);

  const skillIds = useMemo(() => [...new Set((counteredBy.data ?? []).flatMap((c) => c.counter.keySkillIds))].sort(), [counteredBy.data]);
  const itemIds = useMemo(
    () => [...new Set((counteredBy.data ?? []).flatMap((c) => c.counter.recommendedItemIds))].sort(),
    [counteredBy.data],
  );
  const skills = useSkillsByIds(skillIds);
  const items = useItemsByIds(itemIds);
  const skillById = useMemo(() => new Map((skills.data ?? []).map((s) => [s.id, s])), [skills.data]);
  const itemById = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data]);

  if (counteredBy.isPending || strongAgainst.isPending) {
    return <SkeletonList count={3} accessibilityLabel={t('common.loading')} />;
  }
  if (counteredBy.isError || strongAgainst.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void counteredBy.refetch();
          void strongAgainst.refetch();
        }}
      />
    );
  }
  if (counteredBy.data.length === 0 && strongAgainst.data.length === 0) {
    return <EmptyState icon="shield-outline" title={t('heroDetail.noCounters')} />;
  }

  const name = l(hero.name);

  return (
    <View style={styles.stack}>
      {counteredBy.data.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('heroDetail.counteredBy')} subtitle={t('heroDetail.counteredBySubtitle', { hero: name })} accent={colors.danger} />
          {counteredBy.data.map((entry) => (
            <CounterCard
              key={entry.hero.id}
              entry={entry}
              skills={entry.counter.keySkillIds.map((id) => skillById.get(id)).filter((s): s is HeroSkill => Boolean(s))}
              items={entry.counter.recommendedItemIds.map((id) => itemById.get(id)).filter((i): i is Item => Boolean(i))}
              onOpenHero={onOpenHero}
              onQuickView={onQuickView}
            />
          ))}
        </View>
      ) : null}

      {strongAgainst.data.length > 0 ? (
        <View style={styles.group}>
          <SectionHeader title={t('heroDetail.strongAgainst')} subtitle={t('heroDetail.strongAgainstSubtitle', { hero: name })} accent={colors.success} />
          {strongAgainst.data.map(({ hero: target, counter }) => (
            <HeroCard
              key={target.id}
              hero={target}
              variant="row"
              onPress={() => onOpenHero(target.id)}
              trailing={<Text numeric style={[styles.score, { color: colors.success }]}>{counter.effectiveness}</Text>}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function CounterCard({
  entry,
  skills,
  items,
  onOpenHero,
  onQuickView,
}: {
  entry: CounterWithHero;
  skills: HeroSkill[];
  items: Item[];
  onOpenHero: (id: string) => void;
  onQuickView: (target: QuickViewTarget) => void;
}) {
  const { t } = useTranslation();
  const l = useLocalized();
  const { counter, hero } = entry;
  return (
    <View style={styles.card}>
      <HeroCard hero={hero} variant="row" onPress={() => onOpenHero(hero.id)} style={styles.innerHero} />
      <EffectivenessBar value={counter.effectiveness} label={t('ui.effectivenessLabel')} />
      <Text style={cardStyles.body}>{l(counter.reason)}</Text>
      {skills.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t('heroDetail.keySkills')}</Text>
          <View style={cardStyles.wrapRow}>
            {skills.map((skill) => (
              <View key={skill.id} style={styles.skillPill}>
                <Text style={styles.skillPillText}>{l(skill.name)}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {items.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>{t('heroDetail.counterItems')}</Text>
          <View style={styles.items}>
            {items.map((item) => (
              <ItemTile key={item.id} item={item} variant="chip" onPress={() => onQuickView({ type: 'item', item })} />
            ))}
          </View>
        </View>
      ) : null}
      {counter.mistakesToAvoid ? (
        <View style={[styles.block, styles.warning]}>
          <Text style={[styles.blockTitle, { color: colors.danger }]}>{t('heroDetail.mistakes')}</Text>
          <Text style={cardStyles.body}>{l(counter.mistakesToAvoid)}</Text>
        </View>
      ) : null}
      <DataSourceBadge source={counter.dataSource} gameVersionId={counter.gameVersionId} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
  group: { gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  innerHero: { borderWidth: 0, padding: 0, backgroundColor: colors.transparent },
  block: { gap: spacing.sm },
  blockTitle: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  skillPill: { backgroundColor: colors.primaryMuted, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 },
  skillPillText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  warning: { backgroundColor: colors.dangerMuted, borderRadius: radius.md, padding: spacing.md },
  score: { fontSize: fontSize.lg, fontWeight: fontWeight.black, minWidth: 32, textAlign: 'center' },
});
