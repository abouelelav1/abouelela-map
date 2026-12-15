import { Ionicons } from '@expo/vector-icons';
import type { Hero, HeroSkill } from '@abouelela/shared';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { skillAsset } from '@/assets';
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { useHeroSkills } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { forwardChevron } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { Card, cardStyles } from './Card';
import { SLOT_COLORS } from './skillVisuals';


import { Text } from '@/components/ui/AppText';

export function SkillsTab({ hero }: { hero: Hero }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const skills = useHeroSkills(hero.id);

  if (skills.isPending) return <SkeletonList count={4} variant="detail" accessibilityLabel={t('common.loading')} />;
  if (skills.isError) return <ErrorState onRetry={() => void skills.refetch()} />;
  if (skills.data.length === 0) return <EmptyState icon="flash-outline" title={t('heroDetail.noSkills')} />;

  const bySlot = new Map(skills.data.map((s) => [s.slot, s]));

  return (
    <View style={styles.stack}>
      {skills.data.map((skill) => (
        <SkillCard key={skill.id} skill={skill} />
      ))}

      {hero.combos.length > 0 ? (
        <Card title={t('heroDetail.combos')} accent={colors.goldHighlight}>
          {hero.combos.map((combo, index) => (
            <View key={index} style={styles.combo}>
              <View style={styles.sequence}>
                {combo.sequence.map((slot, i) => (
                  <View key={`${slot}-${i}`} style={styles.sequenceStep}>
                    {i > 0 ? <Ionicons name={forwardChevron()} size={14} color={colors.textMuted} /> : null}
                    <View style={[styles.slotPill, { borderColor: SLOT_COLORS[slot] }]}>
                      <Text style={[styles.slotPillText, { color: SLOT_COLORS[slot] }]} numberOfLines={1}>
                        {bySlot.get(slot) ? l(bySlot.get(slot)!.name) : t(`heroDetail.slot.${slot}`)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
              <Text style={cardStyles.body}>{l(combo.description)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

function SkillCard({ skill }: { skill: HeroSkill }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const color = SLOT_COLORS[skill.slot];
  const icon = skillAsset(skill.heroId, skill.slot);
  return (
    <View style={[styles.skill, { borderColor: `${color}55` }]}>
      <View style={styles.skillHead}>
        {icon ? (
          <Image source={icon} style={[styles.skillIcon, { borderColor: color }]} contentFit="cover" transition={120} accessibilityIgnoresInvertColors />
        ) : null}
        <View style={[styles.slotBadge, { backgroundColor: `${color}22` }]}>
          <Text style={[styles.slotBadgeText, { color }]}>{t(`heroDetail.slot.${skill.slot}`)}</Text>
        </View>
        <Text style={styles.skillName} numberOfLines={2}>
          {l(skill.name)}
        </Text>
      </View>
      <Text style={cardStyles.body}>{l(skill.description)}</Text>
      {skill.cooldownSeconds !== null || skill.manaCost ? (
        <View style={styles.costs}>
          {skill.cooldownSeconds !== null ? (
            <View style={styles.cost}>
              <Ionicons name="time-outline" size={13} color={colors.textSecondary} />
              <Text style={styles.costText}>{t('heroDetail.cooldown', { value: skill.cooldownSeconds })}</Text>
            </View>
          ) : null}
          {skill.manaCost ? (
            <View style={styles.cost}>
              <Ionicons name="water-outline" size={13} color="#38BDF8" />
              <Text style={styles.costText}>{t('heroDetail.mana', { value: skill.manaCost })}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  skill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  skillHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  skillIcon: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, backgroundColor: colors.background },
  slotBadge: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  slotBadgeText: { fontSize: fontSize.xs, fontWeight: fontWeight.black },
  skillName: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  costs: { flexDirection: 'row', gap: spacing.md },
  cost: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  costText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  combo: { gap: spacing.sm },
  sequence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  sequenceStep: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  slotPill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3, maxWidth: 150 },
  slotPillText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold },
});
