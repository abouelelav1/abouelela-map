import { Ionicons } from '@expo/vector-icons';
import type { BattleSpell, Build, Emblem, Hero, Item } from '@abouelela/shared';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { QuickViewTarget } from '@/components/QuickViewSheet';
import { DataSourceBadge, EmptyState, ErrorState, ItemTile, SkeletonList } from '@/components/ui';
import { useBattleSpells, useEmblems, useHeroBuilds, useItemsByIds } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { Card, cardStyles } from './Card';

interface BuildsTabProps {
  hero: Hero;
  onQuickView: (target: QuickViewTarget) => void;
}

export function BuildsTab({ hero, onQuickView }: BuildsTabProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const builds = useHeroBuilds(hero.id);
  const emblems = useEmblems();
  const spells = useBattleSpells();
  const itemIds = useMemo(() => [...new Set((builds.data ?? []).flatMap((b) => b.itemIds))].sort(), [builds.data]);
  const items = useItemsByIds(itemIds);

  const emblemById = useMemo(() => new Map((emblems.data ?? []).map((e) => [e.id, e])), [emblems.data]);
  const spellById = useMemo(() => new Map((spells.data ?? []).map((s) => [s.id, s])), [spells.data]);
  const itemById = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data]);

  if (builds.isPending || emblems.isPending || spells.isPending || (itemIds.length > 0 && items.isPending)) {
    return <SkeletonList count={2} variant="detail" accessibilityLabel={t('common.loading')} />;
  }
  if (builds.isError || emblems.isError || spells.isError || items.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void builds.refetch();
          void emblems.refetch();
          void spells.refetch();
          void items.refetch();
        }}
      />
    );
  }

  const recommendedEmblems = hero.recommendedEmblemIds.map((id) => emblemById.get(id)).filter((e): e is Emblem => Boolean(e));
  const recommendedSpells = hero.recommendedSpellIds.map((id) => spellById.get(id)).filter((s): s is BattleSpell => Boolean(s));

  return (
    <View style={styles.stack}>
      {builds.data.length === 0 ? (
        <EmptyState icon="hammer-outline" title={t('heroDetail.noBuilds')} />
      ) : (
        builds.data.map((build) => (
          <BuildCard
            key={build.id}
            build={build}
            items={build.itemIds.map((id) => itemById.get(id)).filter((i): i is Item => Boolean(i))}
            emblem={build.emblemId ? emblemById.get(build.emblemId) : undefined}
            spell={build.battleSpellId ? spellById.get(build.battleSpellId) : undefined}
            onQuickView={onQuickView}
          />
        ))
      )}

      {recommendedEmblems.length > 0 ? (
        <Card title={t('heroDetail.recommendedEmblems')}>
          {recommendedEmblems.map((emblem) => (
            <LinkRow
              key={emblem.id}
              icon="ribbon"
              color={colors.primaryHover}
              title={l(emblem.name)}
              subtitle={l(emblem.description)}
              onPress={() => onQuickView({ type: 'emblem', emblem })}
            />
          ))}
        </Card>
      ) : null}

      {recommendedSpells.length > 0 ? (
        <Card title={t('heroDetail.recommendedSpells')}>
          {recommendedSpells.map((spell) => (
            <LinkRow
              key={spell.id}
              icon="flash"
              color={colors.goldHighlight}
              title={l(spell.name)}
              subtitle={l(spell.description)}
              onPress={() => onQuickView({ type: 'spell', spell })}
            />
          ))}
        </Card>
      ) : null}
    </View>
  );
}

function BuildCard({
  build,
  items,
  emblem,
  spell,
  onQuickView,
}: {
  build: Build;
  items: Item[];
  emblem?: Emblem;
  spell?: BattleSpell;
  onQuickView: (target: QuickViewTarget) => void;
}) {
  const { t } = useTranslation();
  const l = useLocalized();
  const talents = emblem ? emblem.talents.filter((tal) => build.emblemTalentIds.includes(tal.id)) : [];
  const totalCost = items.reduce((sum, item) => sum + item.price, 0);

  return (
    <Card>
      <View style={styles.buildHead}>
        <View style={styles.flex}>
          <Text style={styles.buildTitle}>{l(build.title)}</Text>
          {build.lane ? <Text style={styles.lane}>{t(`lanes.${build.lane}`)}</Text> : null}
        </View>
        <Text style={styles.cost}>{t('ui.gold', { price: totalCost })}</Text>
      </View>

      <View style={styles.itemsGrid}>
        {items.map((item, index) => (
          <View key={item.id} style={styles.itemCell}>
            <ItemTile item={item} variant="chip" badge={String(index + 1)} onPress={() => onQuickView({ type: 'item', item })} />
          </View>
        ))}
      </View>

      <View style={styles.loadout}>
        {emblem ? (
          <Pressable
            style={styles.loadoutCell}
            onPress={() => onQuickView({ type: 'emblem', emblem })}
            accessibilityRole="button"
          >
            <Text style={styles.loadoutLabel}>{t('heroDetail.emblem')}</Text>
            <Text style={styles.loadoutValue} numberOfLines={1}>
              {l(emblem.name)}
            </Text>
            {talents.length ? (
              <Text style={cardStyles.muted} numberOfLines={2}>
                {talents.map((tal) => l(tal.name)).join(' · ')}
              </Text>
            ) : null}
          </Pressable>
        ) : null}
        {spell ? (
          <Pressable
            style={styles.loadoutCell}
            onPress={() => onQuickView({ type: 'spell', spell })}
            accessibilityRole="button"
          >
            <Text style={styles.loadoutLabel}>{t('heroDetail.spell')}</Text>
            <Text style={styles.loadoutValue} numberOfLines={1}>
              {l(spell.name)}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {build.notes ? <Text style={cardStyles.body}>{l(build.notes)}</Text> : null}
      <DataSourceBadge source={build.dataSource} gameVersionId={build.gameVersionId} />
    </Card>
  );
}

function LinkRow({
  icon,
  color,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
      <View style={[styles.linkIcon, { backgroundColor: `${color}1F` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.linkTitle}>{title}</Text>
        <Text style={cardStyles.muted} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  buildHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  buildTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  lane: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  cost: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  itemsGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  itemCell: { width: '33.33%', alignItems: 'center' },
  loadout: { flexDirection: 'row', gap: spacing.sm },
  loadoutCell: { flex: 1, backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  loadoutLabel: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'left' },
  loadoutValue: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  pressed: { opacity: 0.8 },
  linkIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  linkTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
});
