import { HERO_ROLES, type Emblem, type HeroRole } from '@abouelela/shared';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { gameAsset } from '@/assets';
import { BackHeader } from '@/components/layout/BackHeader';
import { StatList } from '@/components/StatList';
import { AssetImage, DataSourceBadge, EmptyState, ErrorState, FilterChips, RoleBadge, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GlowRing } from '@/components/ui/GlowRing';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { RoleIcon } from '@/components/ui/RoleIcon';
import { useEmblems } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, roleColors, spacing } from '@/theme';

/** Emblems guide: per-role filter, attributes and tiered talents. */
export default function EmblemsScreen() {
  const { t } = useTranslation();
  const emblems = useEmblems();
  const [roles, setRoles] = useState<HeroRole[]>([]);
  const list = useMemo(
    () => (emblems.data ?? []).filter((e) => roles.length === 0 || e.recommendedRoles.some((r) => roles.includes(r))),
    [emblems.data, roles],
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={t('guides.emblemsTitle')} subtitle={t('guides.emblemsSubtitle')} />
          <FilterChips
            options={HERO_ROLES.map((r) => ({ value: r, label: t(`roles.${r}`), color: roleColors[r] }))}
            selected={roles}
            onChange={setRoles}
            allLabel={t('guides.allRoles')}
          />
          {emblems.isPending ? (
            <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />
          ) : emblems.isError ? (
            <ErrorState onRetry={() => void emblems.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState icon="ribbon-outline" title={t('guides.emptyTitle')} message={t('guides.emptyBody')} />
          ) : (
            list.map((emblem, i) => (
              <Animated.View key={emblem.id} entering={FadeInDown.delay(Math.min(i, 5) * 60).duration(300)}>
                <EmblemCard emblem={emblem} />
              </Animated.View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function EmblemCard({ emblem }: { emblem: Emblem }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const role = emblem.recommendedRoles[0] ?? 'fighter';
  const color = roleColors[role];
  const tiers = [1, 2, 3].map((tier) => ({ tier, talents: emblem.talents.filter((x) => x.tier === tier) })).filter((g) => g.talents.length > 0);
  return (
    <GradientCard contentStyle={styles.card}>
      <View style={styles.head}>
        <GlowRing size={58} color={color}>
          <AssetImage slot="emblem" id={emblem.id} fallback={<RoleIcon role={role} size={26} />} style={styles.slotImage} />
        </GlowRing>
        <View style={styles.flex}>
          <Text style={styles.name}>{l(emblem.name)}</Text>
          <Text style={styles.desc}>{l(emblem.description)}</Text>
        </View>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{t('guides.bestFor')}</Text>
        {emblem.recommendedRoles.map((r) => (
          <RoleBadge key={r} role={r} />
        ))}
      </View>
      <Text style={styles.section}>{t('guides.attributes')}</Text>
      <StatList stats={emblem.attributes} />
      <Text style={styles.section}>{t('guides.talents')}</Text>
      {tiers.map(({ tier, talents }) => (
        <View key={tier} style={styles.tier}>
          <Text numeric style={styles.tierLabel}>
            {t('guides.talentTier', { tier })}
          </Text>
          {talents.map((talent) => (
            <View key={talent.id} style={styles.talent}>
              <View style={styles.talentHead}>
                {gameAsset('talents', talent.id) ? (
                  <Image source={gameAsset('talents', talent.id)!} style={styles.talentIcon} contentFit="contain" accessibilityIgnoresInvertColors />
                ) : null}
                <Text style={styles.talentName}>{l(talent.name)}</Text>
              </View>
              <Text style={styles.desc}>{l(talent.description)}</Text>
            </View>
          ))}
        </View>
      ))}
      <DataSourceBadge source={emblem.dataSource} gameVersionId={emblem.gameVersionId} />
    </GradientCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  card: { padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  // Fills the GlowRing interior (ring size minus its stroke).
  slotImage: { width: 53, height: 53, borderRadius: 26.5 },
  name: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  desc: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  section: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  tier: { gap: spacing.xs, borderStartWidth: 2, borderStartColor: colors.glowBorder, paddingStart: spacing.md },
  tierLabel: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  talent: { backgroundColor: colors.chip, borderRadius: radius.md, padding: spacing.sm, gap: 2 },
  talentHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  talentIcon: { width: 28, height: 28 },
  talentName: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
});
