import type { Item } from '@abouelela/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, CircleX, Sparkles } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { StatList } from '@/components/StatList';
import { DataSourceBadge, EmptyState, ErrorState, ItemTile, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { ItemIcon, PricePill } from '@/components/ui/ItemTile';
import { useItem, useItemRecipe, useItemsByIds } from '@/db';
import { recipeCost } from '@/domain/items/guide';
import { passiveText } from '@/repositories/itemPassives';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const openItem = (id: string) => router.push({ pathname: '/items/[id]', params: { id } });

/** Item details: header, attributes, passive, upgrade path, when (not) to buy, alternatives. */
export default function ItemDetailScreen() {
  const { t } = useTranslation();
  const l = useLocalized();
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useItem(id);
  const recipe = useItemRecipe(id);
  const alternatives = useItemsByIds(item.data?.alternativeItemIds ?? []);

  if (item.isPending) {
    return (
      <Shell>
        <SkeletonList count={4} accessibilityLabel={t('common.loading')} />
      </Shell>
    );
  }
  if (item.isError) {
    return (
      <Shell>
        <ErrorState onRetry={() => void item.refetch()} />
      </Shell>
    );
  }
  if (!item.data) {
    return (
      <Shell>
        <EmptyState icon="cube-outline" title={t('items.notFoundTitle')} message={t('items.notFoundBody')} />
      </Shell>
    );
  }

  const data = item.data;
  const cost = recipe.data ? recipeCost(data, recipe.data.components) : null;

  const passive = passiveText(data);
  return (
    <Shell>
      <Animated.View entering={FadeInDown.duration(320)}>
        <GradientCard variant="highlight" contentStyle={styles.hero}>
          <View style={styles.iconWrap}>
            <ItemIcon item={data} size={96} />
            <View style={styles.pill}>
              <PricePill price={data.price} />
            </View>
          </View>
          <View style={styles.heroText}>
            <Text style={styles.name} accessibilityRole="header">
              {l(data.name)}
            </Text>
            <View style={styles.tags}>
              <Tag label={t(`itemCategory.${data.category}`)} />
              <Tag label={data.tier === 3 ? t('items.final') : t('items.tier', { tier: data.tier })} gold={data.tier === 3} />
            </View>
          </View>
        </GradientCard>
      </Animated.View>

      {data.stats.length > 0 ? (
        <Section title={t('items.stats')}>
          <StatList stats={data.stats} />
        </Section>
      ) : null}

      {data.passive ? (
        <Section title={t('items.passive')} icon={<Sparkles size={15} color={colors.primaryHover} />}>
          <Text style={styles.passiveName}>{l(data.passive.name)}</Text>
          {passive ? <Text style={styles.body}>{l(passive)}</Text> : null}
        </Section>
      ) : null}

      <Section title={t('items.upgradePath')}>
        {recipe.isPending ? (
          <SkeletonList count={1} />
        ) : recipe.isError || !recipe.data ? (
          <ErrorState onRetry={() => void recipe.refetch()} />
        ) : (
          <View style={styles.path}>
            {recipe.data.components.length === 0 ? (
              <Text style={styles.muted}>{t('items.baseItem')}</Text>
            ) : (
              <>
                <Text style={styles.label}>{t('items.buildsFrom')}</Text>
                <View style={styles.tree}>
                  {recipe.data.components.map((c) => (
                    <ComponentNode key={c.item.id} item={c.item} quantity={c.quantity} depth={0} />
                  ))}
                </View>
                {cost && cost.combineCost > 0 ? (
                  <Text numeric style={styles.combine}>
                    {t('items.combineCost', { cost: cost.combineCost })}
                  </Text>
                ) : null}
              </>
            )}
            {recipe.data.buildsInto.length > 0 ? (
              <>
                <Text style={styles.label}>{t('items.buildsInto')}</Text>
                <View style={styles.wrap}>
                  {recipe.data.buildsInto.map((parent) => (
                    <ItemTile key={parent.id} item={parent} variant="chip" onPress={() => openItem(parent.id)} />
                  ))}
                </View>
              </>
            ) : null}
          </View>
        )}
      </Section>

      {data.whenToBuy ? (
        <Section title={t('items.whenToBuy')} icon={<CircleCheck size={15} color={colors.success} />} tone="success">
          <Text style={styles.body}>{l(data.whenToBuy)}</Text>
        </Section>
      ) : null}
      {data.whenNotToBuy ? (
        <Section title={t('items.whenNotToBuy')} icon={<CircleX size={15} color={colors.danger} />} tone="danger">
          <Text style={styles.body}>{l(data.whenNotToBuy)}</Text>
        </Section>
      ) : null}

      {(alternatives.data ?? []).length > 0 ? (
        <Section title={t('items.alternatives')}>
          <View style={styles.altList}>
            {(alternatives.data ?? []).map((alt) => (
              <ItemTile key={alt.id} item={alt} variant="row" onPress={() => openItem(alt.id)} />
            ))}
          </View>
        </Section>
      ) : null}

      <DataSourceBadge source={data.dataSource} gameVersionId={data.gameVersionId} />
    </Shell>
  );
}

/** One component of the upgrade tree; loads its own sub-components (offline DB). */
function ComponentNode({ item, quantity, depth }: { item: Item; quantity: number; depth: number }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const recipe = useItemRecipe(depth < 2 ? item.id : undefined);
  const children = recipe.data?.components ?? [];
  return (
    <View style={[styles.node, depth > 0 && (isRTL() ? styles.nodeIndentRtl : styles.nodeIndent)]}>
      <Pressable onPress={() => openItem(item.id)} accessibilityRole="link" style={styles.nodeRow}>
        <ItemIcon item={item} size={40} glow={false} />
        <View style={styles.flex}>
          <Text style={styles.nodeName} numberOfLines={1}>
            {l(item.name)}
          </Text>
          <Text numeric style={styles.nodePrice}>
            {item.price}
          </Text>
        </View>
        {quantity > 1 ? (
          <Text numeric style={styles.qty}>
            {t('items.quantity', { count: quantity })}
          </Text>
        ) : null}
      </Pressable>
      {children.map((c) => (
        <ComponentNode key={c.item.id} item={c.item} quantity={c.quantity} depth={depth + 1} />
      ))}
    </View>
  );
}

function Section({ title, icon, tone, children }: { title: string; icon?: ReactNode; tone?: 'success' | 'danger'; children: ReactNode }) {
  return (
    <GradientCard contentStyle={[styles.section, tone === 'success' && styles.success, tone === 'danger' && styles.danger]}>
      <View style={styles.sectionHead}>
        {icon}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </GradientCard>
  );
}

function Tag({ label, gold }: { label: string; gold?: boolean }) {
  return (
    <View style={[styles.tag, gold && styles.tagGold]}>
      <Text style={[styles.tagText, gold && { color: colors.goldHighlight }]}>{label}</Text>
    </View>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <BackHeader />
          {children}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg },
  iconWrap: { alignItems: 'center', paddingBottom: spacing.sm },
  pill: { position: 'absolute', bottom: -4 },
  heroText: { flex: 1, gap: spacing.sm },
  name: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.chip, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  tagGold: { borderColor: 'rgba(245,158,11,0.6)' },
  tagText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  section: { padding: spacing.lg, gap: spacing.sm },
  success: { borderStartWidth: 3, borderStartColor: colors.success },
  danger: { borderStartWidth: 3, borderStartColor: colors.danger },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sectionTitle: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  passiveName: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  body: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  path: { gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  tree: { gap: spacing.xs },
  node: { gap: spacing.xs },
  nodeIndent: { marginLeft: spacing.xl, paddingLeft: spacing.sm, borderLeftWidth: 1, borderLeftColor: colors.border },
  nodeIndentRtl: { marginRight: spacing.xl, paddingRight: spacing.sm, borderRightWidth: 1, borderRightColor: colors.border },
  nodeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 2 },
  flex: { flex: 1 },
  nodeName: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  nodePrice: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  qty: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  combine: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  altList: { gap: spacing.sm },
});
