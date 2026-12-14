import type { Build, Hero, Item } from '@abouelela/shared';
import { Cloud, Globe, Smartphone } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { HeroAvatar, ItemTile } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { buildCost } from '@/domain/builds/draft';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

interface BuildRowProps {
  build: Build;
  hero: Hero | undefined;
  itemsById: ReadonlyMap<string, Item>;
  /** Only for the player's own builds. */
  sync?: { syncedAt: string | null; isPublic: boolean };
  onPress: () => void;
}

/** Compact build card: hero, title, lane, the six items in order and the total gold. */
export function BuildRow({ build, hero, itemsById, sync, onPress }: BuildRowProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const cost = buildCost(build.itemIds, itemsById);
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={`${hero ? l(hero.name) : build.heroId} — ${l(build.title)}`}>
      {({ pressed }) => (
        <GradientCard contentStyle={[styles.card, pressed && styles.pressed]}>
          <View style={styles.head}>
            {hero ? <HeroAvatar hero={hero} size={46} showRoleBadge /> : null}
            <View style={styles.flex}>
              <Text style={styles.title} numberOfLines={1}>
                {l(build.title)}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {[hero ? l(hero.name) : build.heroId, build.lane ? t(`lanes.${build.lane}`) : null].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Text numeric style={styles.cost}>
              {cost}
            </Text>
          </View>
          <View style={styles.items}>
            {build.itemIds.map((id) => {
              const item = itemsById.get(id);
              return item ? <ItemTile key={id} item={item} variant="slot" size={40} /> : <View key={id} style={styles.missing} />;
            })}
          </View>
          {sync ? (
            <View style={styles.tags}>
              <Tag icon={sync.syncedAt ? <Cloud size={11} color={colors.success} /> : <Smartphone size={11} color={colors.textSecondary} />} label={sync.syncedAt ? t('builds.synced') : t('builds.localOnly')} />
              {sync.isPublic ? <Tag icon={<Globe size={11} color={colors.goldHighlight} />} label={t('builds.publicTag')} /> : null}
            </View>
          ) : null}
        </GradientCard>
      )}
    </Pressable>
  );
}

function Tag({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.tag}>
      {icon}
      <Text style={styles.tagText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm },
  pressed: { opacity: 0.85 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  meta: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  cost: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.bold },
  items: { flexDirection: 'row', justifyContent: 'space-between' },
  missing: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.chip },
  tags: { flexDirection: 'row', gap: spacing.xs },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.chip, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  tagText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.semibold },
});
