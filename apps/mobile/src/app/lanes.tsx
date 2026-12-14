import { LANES, type LaneGuide, type Lane, type LocalizedText } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert, Crosshair, Flag, Route } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { QuickViewSheet, type QuickViewTarget } from '@/components/QuickViewSheet';
import { BackHeader } from '@/components/layout/BackHeader';
import { CategoryTabs, DataSourceBadge, EmptyState, ErrorState, HeroAvatar, RoleBadge, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { useBattleSpells, useEmblems, useHeroes, useLaneGuides } from '@/db';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';


const isLane = (v: string | undefined): v is Lane => (LANES as readonly string[]).includes(v ?? '');

/** Roles & Lanes guide: lane tabs, rotation timeline, positioning, objectives, picks. */
export default function LanesScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ lane?: string }>();
  const lane: Lane = isLane(params.lane) ? params.lane : 'exp';
  const guides = useLaneGuides();
  const [quickView, setQuickView] = useState<QuickViewTarget | null>(null);
  const guide = guides.data?.find((g) => g.lane === lane) ?? null;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader title={t('guides.lanesTitle')} subtitle={t('guides.lanesSubtitle')} />
          <CategoryTabs<Lane> tabs={LANES.map((value) => ({ value, label: t(`lanes.${value}`) }))} value={lane} onChange={(next) => router.setParams({ lane: next })} />
          {guides.isPending ? (
            <SkeletonList count={3} variant="detail" accessibilityLabel={t('common.loading')} />
          ) : guides.isError ? (
            <ErrorState onRetry={() => void guides.refetch()} />
          ) : !guide ? (
            <EmptyState icon="map-outline" title={t('guides.noGuideTitle')} message={t('guides.noGuideBody')} />
          ) : (
            <Animated.View key={lane} entering={FadeIn.duration(260)} style={styles.stack}>
              <GuideBody guide={guide} onQuickView={setQuickView} />
            </Animated.View>
          )}
        </ScrollView>
      </SafeAreaView>
      <QuickViewSheet target={quickView} onClose={() => setQuickView(null)} />
    </GradientBackground>
  );
}

function GuideBody({ guide, onQuickView }: { guide: LaneGuide; onQuickView: (t: QuickViewTarget) => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const spells = useBattleSpells();
  const emblems = useEmblems();
  const heroes = useHeroes({ lanes: [guide.lane] });
  const recSpells = guide.recommendedSpellIds.map((id) => spells.data?.find((s) => s.id === id)).filter((s) => s !== undefined);
  const recEmblems = guide.recommendedEmblemIds.map((id) => emblems.data?.find((e) => e.id === id)).filter((e) => e !== undefined);

  return (
    <>
      <GradientCard variant="highlight" contentStyle={styles.hero}>
        <Text style={styles.title} accessibilityRole="header">
          {l(guide.title)}
        </Text>
        <Text style={styles.body}>{l(guide.summary)}</Text>
        <View style={styles.row}>
          <Text style={styles.label}>{t('guides.primaryRoles')}</Text>
          {guide.primaryRoles.map((r) => (
            <RoleBadge key={r} role={r} size="md" />
          ))}
        </View>
      </GradientCard>

      <Section title={t('guides.rotation')} icon={<Route size={16} color={colors.goldHighlight} />}>
        {(['early', 'mid', 'late'] as const).map((phase, i, all) => (
          <View key={phase} style={styles.step}>
            <View style={styles.track}>
              <LinearGradient colors={gradients.gold} style={styles.node}>
                <Text numeric style={styles.nodeText}>
                  {i + 1}
                </Text>
              </LinearGradient>
              {i < all.length - 1 ? <View style={styles.line} /> : null}
            </View>
            <View style={styles.stepBody}>
              <Text style={styles.phase}>{t(`guides.phases.${phase}`)}</Text>
              <Text style={styles.body}>{l(guide.rotation[phase])}</Text>
            </View>
          </View>
        ))}
      </Section>

      <BulletSection title={t('guides.positioning')} icon={<Crosshair size={16} color={colors.primaryHover} />} items={guide.positioning} color={colors.primaryHover} />
      <BulletSection title={t('guides.objectives')} icon={<Flag size={16} color={colors.success} />} items={guide.objectives} color={colors.success} />
      {guide.mistakes.length > 0 ? (
        <BulletSection title={t('guides.mistakes')} icon={<CircleAlert size={16} color={colors.danger} />} items={guide.mistakes} color={colors.danger} />
      ) : null}

      {recSpells.length > 0 || recEmblems.length > 0 ? (
        <Section title={`${t('guides.recommendedSpells')} · ${t('guides.recommendedEmblems')}`}>
          <View style={styles.wrap}>
            {recSpells.map((spell) => (
              <Chip key={spell.id} label={l(spell.name)} color={colors.goldHighlight} onPress={() => onQuickView({ type: 'spell', spell })} />
            ))}
            {recEmblems.map((emblem) => (
              <Chip key={emblem.id} label={l(emblem.name)} color={colors.primaryHover} onPress={() => onQuickView({ type: 'emblem', emblem })} />
            ))}
          </View>
        </Section>
      ) : null}

      {(heroes.data ?? []).length > 0 ? (
        <Section title={t('guides.heroesForLane')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.heroes}>
            {(heroes.data ?? []).map((hero) => (
              <Pressable key={hero.id} onPress={() => router.push({ pathname: '/hero/[id]', params: { id: hero.id } })} style={styles.heroCell} accessibilityRole="link">
                <HeroAvatar hero={hero} size={56} showRoleBadge />
                <Text style={styles.heroName} numberOfLines={1}>
                  {l(hero.name)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Section>
      ) : null}

      <DataSourceBadge source={guide.dataSource} gameVersionId={guide.gameVersionId} />
    </>
  );
}

function Section({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <GradientCard contentStyle={styles.section}>
      <View style={styles.sectionHead}>
        {icon}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </GradientCard>
  );
}

function BulletSection({ title, icon, items, color }: { title: string; icon: ReactNode; items: LocalizedText[]; color: string }) {
  const l = useLocalized();
  return (
    <Section title={title} icon={icon}>
      {items.map((item, i) => (
        <View key={i} style={styles.bullet}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={[styles.body, styles.flex]}>{l(item)}</Text>
        </View>
      ))}
    </Section>
  );
}

function Chip({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.chip, { borderColor: `${color}88` }, pressed && styles.pressed]}>
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  stack: { gap: spacing.lg },
  hero: { padding: spacing.lg, gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, textAlign: 'left' },
  body: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  section: { padding: spacing.lg, gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sectionTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left', flexShrink: 1 },
  step: { flexDirection: 'row', gap: spacing.md },
  track: { alignItems: 'center', width: 28 },
  node: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  nodeText: { color: colors.background, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  line: { flex: 1, width: 2, backgroundColor: 'rgba(245,158,11,0.35)', marginVertical: 2 },
  stepBody: { flex: 1, gap: 2, paddingBottom: spacing.md },
  phase: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.chip },
  chipText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.8 },
  heroes: { gap: spacing.md, paddingVertical: spacing.xs },
  heroCell: { alignItems: 'center', width: 72, gap: 4 },
  heroName: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'center' },
});
