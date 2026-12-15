import type { HeroSkill, Item } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { ChevronDown, ChevronUp, Lightbulb, TriangleAlert } from 'lucide-react-native';
import { memo, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { QuickViewTarget } from '@/components/QuickViewSheet';
import { Text } from '@/components/ui/AppText';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { EffectivenessBar } from '@/components/ui/EffectivenessBar';
import { HeroAvatar } from '@/components/ui/HeroAvatar';
import { ItemTile } from '@/components/ui/ItemTile';
import { RoleBadge } from '@/components/ui/RoleBadge';
import type { CounterWithHero } from '@/db';
import { effectivenessTier } from '@/domain/counters/compare';
import { SLOT_COLORS } from '@/features/hero/skillVisuals';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const TIER_COLORS = { hard: colors.danger, strong: colors.gold, soft: colors.primaryHover } as const;

interface CounterDetailCardProps {
  entry: CounterWithHero;
  skills: HeroSkill[];
  items: Item[];
  rank?: number;
  defaultExpanded?: boolean;
  onOpenHero: (id: string) => void;
  onQuickView: (target: QuickViewTarget) => void;
}

/**
 * Counter hero card (ref 03): portrait with role badge, effectiveness bar and an expandable
 * "Why it counters / Key skills / Counter items / Mistakes to avoid" body.
 */
export const CounterDetailCard = memo(function CounterDetailCard({
  entry,
  skills,
  items,
  rank,
  defaultExpanded = false,
  onOpenHero,
  onQuickView,
}: CounterDetailCardProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const { counter, hero } = entry;
  const tier = effectivenessTier(counter.effectiveness);
  const tierColor = TIER_COLORS[tier];
  const Chevron = expanded ? ChevronUp : ChevronDown;

  const toggle = () => {
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setExpanded((v) => !v);
  };

  return (
    <View style={[styles.card, expanded && { borderColor: `${tierColor}88` }]}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? t('heroDetail.hideDetails') : t('heroDetail.showDetails')}
        style={styles.head}
      >
        {rank !== undefined ? (
          <Text numeric style={[styles.rank, rank === 1 && { color: colors.goldHighlight }]}>
            #{rank}
          </Text>
        ) : null}
        <Pressable onPress={() => onOpenHero(hero.id)} accessibilityRole="link" accessibilityLabel={l(hero.name)}>
          <HeroAvatar hero={hero} size={58} showRoleBadge ringColor={tierColor} />
        </Pressable>
        <View style={styles.headText}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {l(hero.name)}
            </Text>
            <View style={[styles.tier, { borderColor: `${tierColor}99`, backgroundColor: `${tierColor}1F` }]}>
              <Text style={[styles.tierText, { color: tierColor }]}>{t(`counters.tiers.${tier}`)}</Text>
            </View>
          </View>
          <View style={styles.roles}>
            {hero.roles.map((role) => (
              <RoleBadge key={role} role={role} size="sm" />
            ))}
          </View>
          <EffectivenessBar value={counter.effectiveness} label={t('ui.effectivenessLabel')} />
        </View>
        <Chevron size={18} color={colors.textSecondary} />
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          {counter.reason ? (
            <Block icon={<Lightbulb size={14} color={colors.goldHighlight} />} title={t('heroDetail.whyCounters')}>
              <Text style={styles.text}>{l(counter.reason)}</Text>
            </Block>
          ) : null}
          {skills.length > 0 ? (
            <Block title={t('heroDetail.keySkills')}>
              <View style={styles.wrap}>
                {skills.map((skill) => (
                  <View key={skill.id} style={[styles.skill, { borderColor: `${SLOT_COLORS[skill.slot]}88` }]}>
                    <View style={[styles.dot, { backgroundColor: SLOT_COLORS[skill.slot] }]} />
                    <Text style={styles.skillText}>{l(skill.name)}</Text>
                  </View>
                ))}
              </View>
            </Block>
          ) : null}
          {items.length > 0 ? (
            <Block title={t('heroDetail.counterItems')}>
              <View style={styles.wrap}>
                {items.map((item) => (
                  <ItemTile key={item.id} item={item} variant="chip" onPress={() => onQuickView({ type: 'item', item })} />
                ))}
              </View>
            </Block>
          ) : null}
          {counter.mistakesToAvoid ? (
            <View style={styles.warning}>
              <Block icon={<TriangleAlert size={14} color={colors.danger} />} title={t('heroDetail.mistakes')} color={colors.danger}>
                <Text style={styles.text}>{l(counter.mistakesToAvoid)}</Text>
              </Block>
            </View>
          ) : null}
          <DataSourceBadge source={counter.dataSource} gameVersionId={counter.gameVersionId} />
        </View>
      ) : null}
    </View>
  );
});

function Block({ title, icon, color = colors.goldHighlight, children }: { title: string; icon?: React.ReactNode; color?: string; children: React.ReactNode }) {
  return (
    <View style={styles.block}>
      <View style={styles.blockHead}>
        {icon}
        <Text style={[styles.blockTitle, { color }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: gradients.card[0],
    borderColor: colors.glowBorder,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rank: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: fontWeight.bold, minWidth: 24, textAlign: 'center' },
  headText: { flex: 1, gap: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  name: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left', flexShrink: 1 },
  tier: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  tierText: { fontSize: 11, fontWeight: fontWeight.bold },
  roles: { flexDirection: 'row', gap: spacing.xs },
  body: { gap: spacing.md, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border },
  block: { gap: spacing.xs },
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  blockTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  text: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  skill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  skillText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  warning: { backgroundColor: colors.dangerMuted, borderRadius: radius.md, padding: spacing.md },
});
