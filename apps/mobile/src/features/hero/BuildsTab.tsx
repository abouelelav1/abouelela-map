import { Ionicons } from '@expo/vector-icons';
import type { BattleSpell, Build, Emblem, Hero, HeroSkill, Item } from '@abouelela/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Fragment, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { gameAsset, skillAsset } from '@/assets';
import type { QuickViewTarget } from '@/components/QuickViewSheet';
import { DataSourceBadge, EmptyState, ErrorState, GlowRing, HeroAvatar, ItemTile, SkeletonList } from '@/components/ui';
import type { CounterWithHero } from '@/db';
import { useBattleSpells, useCountersFor, useEmblems, useHeroBuilds, useHeroSkills, useItemsByIds } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, glow, gradients, radius, spacing } from '@/theme';

import { Card, cardStyles } from './Card';
import { SLOT_COLORS, SLOT_ICONS, SLOT_SHORT } from './skillVisuals';
import { Text } from '@/components/ui/AppText';

interface BuildsTabProps {
  hero: Hero;
  onQuickView: (target: QuickViewTarget) => void;
  onOpenHero: (id: string) => void;
}

const SLOT_SIZE = 56;

/**
 * Hero guide layout: Build (6 glowing slots + spare items) → Emblem & Talents → Skill upgrade
 * priority (ULT → S1 → S2) → Battle Spell → Countered By, one guide card per editorial build.
 */
export function BuildsTab({ hero, onQuickView, onOpenHero }: BuildsTabProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const builds = useHeroBuilds(hero.id);
  const emblems = useEmblems();
  const spells = useBattleSpells();
  const skills = useHeroSkills(hero.id);
  const counteredBy = useCountersFor(hero.id);
  const itemIds = useMemo(
    () => [...new Set((builds.data ?? []).flatMap((b) => [...b.itemIds, ...b.spareItemIds]))].sort(),
    [builds.data],
  );
  const items = useItemsByIds(itemIds);

  const emblemById = useMemo(() => new Map((emblems.data ?? []).map((e) => [e.id, e])), [emblems.data]);
  const spellById = useMemo(() => new Map((spells.data ?? []).map((s) => [s.id, s])), [spells.data]);
  const itemById = useMemo(() => new Map((items.data ?? []).map((i) => [i.id, i])), [items.data]);
  const skillBySlot = useMemo(() => new Map((skills.data ?? []).map((s) => [s.slot, s])), [skills.data]);

  const queries = [builds, emblems, spells, skills, counteredBy, items] as const;
  if (builds.isPending || emblems.isPending || spells.isPending || skills.isPending || counteredBy.isPending || (itemIds.length > 0 && items.isPending)) {
    return <SkeletonList count={2} variant="detail" accessibilityLabel={t('common.loading')} />;
  }
  if (builds.isError || emblems.isError || spells.isError || skills.isError || counteredBy.isError || items.isError) {
    return <ErrorState onRetry={() => queries.forEach((q) => void q.refetch())} />;
  }

  const pick = <T,>(ids: readonly string[], map: Map<string, T>) => ids.map((id) => map.get(id)).filter((x): x is T => Boolean(x));
  const recommendedEmblems = pick(hero.recommendedEmblemIds, emblemById);
  const recommendedSpells = pick(hero.recommendedSpellIds, spellById);

  return (
    <View style={styles.stack}>
      {builds.data.length === 0 ? (
        <EmptyState icon="hammer-outline" title={t('heroDetail.noBuilds')} />
      ) : (
        builds.data.map((build) => (
          <GuideCard
            key={build.id}
            build={build}
            items={pick(build.itemIds, itemById)}
            spares={pick(build.spareItemIds, itemById)}
            emblem={build.emblemId ? emblemById.get(build.emblemId) : undefined}
            spells={[
              ...(build.battleSpellId && spellById.get(build.battleSpellId) ? [spellById.get(build.battleSpellId)!] : []),
              ...recommendedSpells.filter((s) => s.id !== build.battleSpellId),
            ].slice(0, 3)}
            priority={build.skillPriority.map((slot) => skillBySlot.get(slot)).filter((s): s is HeroSkill => Boolean(s))}
            counteredBy={counteredBy.data.slice(0, 4)}
            onQuickView={onQuickView}
            onOpenHero={onOpenHero}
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
    </View>
  );
}

export function GuideCard({
  build,
  items,
  spares,
  emblem,
  spells,
  priority,
  counteredBy,
  onQuickView,
  onOpenHero,
}: {
  build: Build;
  items: Item[];
  spares: Item[];
  emblem?: Emblem;
  spells: BattleSpell[];
  priority: HeroSkill[];
  counteredBy: CounterWithHero[];
  onQuickView: (target: QuickViewTarget) => void;
  onOpenHero: (id: string) => void;
}) {
  const { t } = useTranslation();
  const l = useLocalized();
  const talents = emblem ? emblem.talents.filter((tal) => build.emblemTalentIds.includes(tal.id)) : [];
  const totalCost = items.reduce((sum, item) => sum + item.price, 0);

  return (
    <View style={styles.guide}>
      <LinearGradient colors={['#1E2027', '#14151A', '#0C0D11']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.guideInner}>
        <View style={styles.guideHead}>
          <View style={styles.flex}>
            <Text style={styles.buildTitle}>{l(build.title)}</Text>
            {build.lane ? <Text style={styles.lane}>{t(`lanes.${build.lane}`)}</Text> : null}
          </View>
          <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.costPill}>
            <Text numeric style={styles.costText}>{t('heroDetail.totalCost', { price: totalCost })}</Text>
          </LinearGradient>
        </View>

        <Section title={t('heroDetail.buildSection')} trailingTitle={spares.length ? t('heroDetail.spareItems') : undefined}>
          <View style={styles.buildRow}>
            <View style={styles.coreGrid}>
              {items.map((item, index) => (
                <View key={item.id} style={styles.coreCell}>
                  <ItemTile
                    item={item}
                    variant="slot"
                    size={SLOT_SIZE}
                    badge={String(index + 1)}
                    onPress={() => onQuickView({ type: 'item', item })}
                  />
                </View>
              ))}
            </View>
            {spares.length ? (
              <>
                <LinearGradient colors={['rgba(245,158,11,0)', colors.gold, 'rgba(245,158,11,0)']} style={styles.divider} />
                <View style={styles.spares}>
                  {spares.map((item) => (
                    <ItemTile key={item.id} item={item} variant="slot" size={46} onPress={() => onQuickView({ type: 'item', item })} />
                  ))}
                </View>
              </>
            ) : null}
          </View>
        </Section>

        {emblem ? (
          <Section title={t('heroDetail.emblemTalents')}>
            <View style={styles.circleRow}>
              <CircleChoice
                label={l(emblem.name)}
                color={glow.gold}
                colorEnd={glow.purple}
                source={gameAsset('emblems', emblem.id)}
                icon="ribbon"
                size={52}
                onPress={() => onQuickView({ type: 'emblem', emblem })}
              />
              {talents.map((talent) => (
                <CircleChoice
                  key={talent.id}
                  label={l(talent.name)}
                  color={colors.primaryHover}
                  source={gameAsset('talents', talent.id)}
                  icon={talent.tier === 3 ? 'diamond' : talent.tier === 2 ? 'prism' : 'triangle'}
                  size={44}
                  onPress={() => onQuickView({ type: 'emblem', emblem })}
                />
              ))}
            </View>
          </Section>
        ) : null}

        {priority.length ? (
          <Section title={t('heroDetail.skillPriority')}>
            <View style={styles.priorityRow} accessible accessibilityLabel={priority.map((s) => `${SLOT_SHORT[s.slot]} ${l(s.name)}`).join(', ')}>
              {priority.map((skill, index) => (
                <Fragment key={skill.id}>
                  {index > 0 ? (
                    <Ionicons name={isRTL() ? 'arrow-back' : 'arrow-forward'} size={16} color={colors.textSecondary} style={styles.arrow} />
                  ) : null}
                  <View style={styles.skillCell}>
                    <GlowRing size={48} color={SLOT_COLORS[skill.slot]}>
                      <RoundPicture source={skillAsset(skill.heroId, skill.slot)} size={42} fallback={<Ionicons name={SLOT_ICONS[skill.slot]} size={20} color={SLOT_COLORS[skill.slot]} />} />
                    </GlowRing>
                    <View style={[styles.slotTag, { borderColor: SLOT_COLORS[skill.slot] }]}>
                      <Text numeric style={[styles.slotTagText, { color: SLOT_COLORS[skill.slot] }]}>{SLOT_SHORT[skill.slot]}</Text>
                    </View>
                    <Text style={styles.circleLabel} numberOfLines={2}>
                      {l(skill.name)}
                    </Text>
                  </View>
                </Fragment>
              ))}
            </View>
          </Section>
        ) : null}

        {spells.length ? (
          <Section title={t('heroDetail.battleSpell')}>
            <View style={styles.circleRow}>
              {spells.map((spell, index) => (
                <CircleChoice
                  key={spell.id}
                  label={l(spell.name)}
                  color={index === 0 ? glow.gold : colors.primaryHover}
                  source={gameAsset('spells', spell.id)}
                  icon="flash"
                  size={index === 0 ? 52 : 44}
                  onPress={() => onQuickView({ type: 'spell', spell })}
                />
              ))}
            </View>
          </Section>
        ) : null}

        {counteredBy.length ? (
          <Section title={t('heroDetail.counteredBy')}>
            <View style={styles.circleRow}>
              {counteredBy.map(({ hero }) => (
                <Pressable
                  key={hero.id}
                  onPress={() => onOpenHero(hero.id)}
                  accessibilityRole="button"
                  accessibilityLabel={l(hero.name)}
                  style={({ pressed }) => [styles.circleCell, pressed && styles.pressed]}
                >
                  <HeroAvatar hero={hero} size={48} ringColor={colors.danger} />
                  <Text style={styles.circleLabel} numberOfLines={1}>
                    {l(hero.name)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Section>
        ) : null}

        {build.notes ? <Text style={cardStyles.body}>{l(build.notes)}</Text> : null}
        <DataSourceBadge source={build.dataSource} gameVersionId={build.gameVersionId} />
      </LinearGradient>
    </View>
  );
}

/** Guide section with the small gold crest + title used in the hero guide reference. */
function Section({ title, trailingTitle, children }: { title: string; trailingTitle?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.crest}>
          <Ionicons name="shield" size={10} color={colors.background} />
        </LinearGradient>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
        {trailingTitle ? <Text style={styles.sectionTrailing}>{trailingTitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

type ImageSource = ReturnType<typeof gameAsset>;
/** The real game picture; the plain icon only where the app has none. */
function RoundPicture({ source, size, fallback }: { source: ImageSource; size: number; fallback: ReactNode }) {
  return source ? <Image source={source} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" accessible={false} /> : fallback;
}

function CircleChoice({
  label,
  color,
  colorEnd,
  source,
  icon,
  size,
  onPress,
}: {
  label: string;
  color: string;
  colorEnd?: string;
  source: ImageSource;
  icon: keyof typeof Ionicons.glyphMap;
  size: number;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.circleCell, pressed && styles.pressed]}>
      <GlowRing size={size} color={color} colorEnd={colorEnd}>
        <RoundPicture source={source} size={size - 6} fallback={<Ionicons name={icon} size={size * 0.4} color={color} />} />
      </GlowRing>
      <Text style={styles.circleLabel} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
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
      <GlowRing size={38} color={color} glow={false}>
        <Ionicons name={icon} size={16} color={color} />
      </GlowRing>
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
  stack: { gap: spacing.lg },
  flex: { flex: 1, gap: 2 },
  guide: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  guideInner: { borderRadius: radius.xl - 1, padding: spacing.lg, gap: spacing.lg },
  guideHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  buildTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  lane: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  costPill: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 4 },
  costText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  section: { gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  crest: { width: 18, height: 18, borderRadius: 5, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] },
  sectionTitle: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  sectionTrailing: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  buildRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  coreGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.sm },
  coreCell: { width: '33.33%', alignItems: 'center' },
  divider: { width: 1.5, alignSelf: 'stretch', borderRadius: 1 },
  spares: { gap: spacing.md, alignItems: 'center', paddingHorizontal: spacing.xs },
  circleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, alignItems: 'flex-start' },
  circleCell: { width: 68, alignItems: 'center', gap: spacing.xs },
  circleLabel: { color: colors.textSecondary, fontSize: 10, lineHeight: 13, textAlign: 'center' },
  priorityRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: spacing.xs },
  arrow: { marginTop: 24 },
  skillCell: { width: 76, alignItems: 'center', gap: 4 },
  slotTag: { marginTop: -12, backgroundColor: colors.background, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 6 },
  slotTagText: { fontSize: 10, fontWeight: fontWeight.black, letterSpacing: 0.5 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  pressed: { opacity: 0.8 },
  linkTitle: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
});
