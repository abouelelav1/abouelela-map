import { LANES, type BattleSpell, type Lane } from '@abouelela/shared';
import { Timer } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { AssetImage, DataSourceBadge, EmptyState, ErrorState, FilterChips, RoleBadge, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GlowRing } from '@/components/ui/GlowRing';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { useBattleSpells } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { stripDirectionMarks } from '@/lib/rtl';
import { colors, fontSize, fontWeight, glow, radius, spacing } from '@/theme';

/** Battle spells guide: lane filter, cooldown, best roles/lanes and pro tips. */
export default function SpellsScreen() {
  const { t } = useTranslation();
  const spells = useBattleSpells();
  const [lanes, setLanes] = useState<Lane[]>([]);
  const list = useMemo(
    () =>
      (spells.data ?? [])
        .filter((s) => lanes.length === 0 || s.recommendedLanes.some((l) => lanes.includes(l)))
        .sort((a, b) => a.cooldownSeconds - b.cooldownSeconds),
    [spells.data, lanes],
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={t('guides.spellsTitle')} subtitle={t('guides.spellsSubtitle')} />
          <FilterChips options={LANES.map((l) => ({ value: l, label: t(`lanes.${l}`) }))} selected={lanes} onChange={setLanes} allLabel={t('guides.allLanes')} />
          {spells.isPending ? (
            <SkeletonList count={4} accessibilityLabel={t('common.loading')} />
          ) : spells.isError ? (
            <ErrorState onRetry={() => void spells.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="flash-outline" title={t('guides.emptyTitle')} message={t('guides.emptyBody')} />
          ) : (
            list.map((spell, i) => (
              <Animated.View key={spell.id} entering={FadeInDown.delay(Math.min(i, 6) * 50).duration(280)}>
                <SpellCard spell={spell} />
              </Animated.View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function SpellCard({ spell }: { spell: BattleSpell }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const monogram = stripDirectionMarks(spell.name.en).slice(0, 2).toUpperCase();
  return (
    <GradientCard contentStyle={styles.card}>
      <View style={styles.head}>
        <GlowRing size={54} color={glow.purple} colorEnd={glow.gold}>
          <AssetImage
            slot="spell"
            id={spell.id}
            fallback={
              <Text numeric style={styles.mono}>
                {monogram}
              </Text>
            }
            style={styles.slotImage}
          />
        </GlowRing>
        <View style={styles.flex}>
          <Text style={styles.name}>{l(spell.name)}</Text>
          <View style={styles.cd}>
            <Timer size={12} color={colors.goldHighlight} />
            <Text numeric style={styles.cdText}>
              {t('guides.cooldown', { value: spell.cooldownSeconds })}
            </Text>
          </View>
        </View>
      </View>
      <Text style={styles.desc}>{l(spell.description)}</Text>
      <View style={styles.row}>
        {spell.recommendedRoles.map((r) => (
          <RoleBadge key={r} role={r} />
        ))}
      </View>
      {spell.recommendedLanes.length > 0 ? (
        <View style={styles.row}>
          <Text style={styles.label}>{t('guides.lanes')}</Text>
          {spell.recommendedLanes.map((lane) => (
            <View key={lane} style={styles.lane}>
              <Text style={styles.laneText}>{t(`lanes.${lane}`)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {spell.tips ? (
        <View style={styles.tip}>
          <Text style={styles.tipTitle}>{t('guides.tip')}</Text>
          <Text style={styles.desc}>{l(spell.tips)}</Text>
        </View>
      ) : null}
      <DataSourceBadge source={spell.dataSource} gameVersionId={spell.gameVersionId} />
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  card: { padding: spacing.lg, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  // Fills the GlowRing interior (ring size minus its stroke).
  slotImage: { width: 49, height: 49, borderRadius: 24.5 },
  mono: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  name: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  cd: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cdText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  desc: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  lane: { backgroundColor: colors.chip, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  laneText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
  tip: { backgroundColor: 'rgba(124,58,237,0.1)', borderRadius: radius.md, padding: spacing.sm, gap: 2 },
  tipTitle: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
});
