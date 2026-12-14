import type { Hero } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, gradients, radius, roleColors, spacing } from '@/theme';

import { HeroAvatar } from './HeroAvatar';
import { RoleBadge } from './RoleBadge';
import { TierBadge } from './TierBadge';
import { Text } from './AppText';

interface HeroCardProps {
  hero: Hero;
  onPress?: () => void;
  /** `grid` = compact tile for 2–3 column grids, `row` = full-width list row. */
  variant?: 'grid' | 'row';
  /** Optional content rendered at the trailing edge of a `row` card (e.g. a score). */
  trailing?: ReactNode;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

const DIFFICULTY_DOTS = { easy: 1, medium: 2, hard: 3 } as const;

export function HeroCard({ hero, onPress, variant = 'grid', trailing, selected = false, style }: HeroCardProps) {
  const { t } = useTranslation();
  const l = useLocalized();
  const name = l(hero.name);
  const dots = DIFFICULTY_DOTS[hero.difficulty];

  const difficulty = (
    <View style={styles.difficulty} accessibilityLabel={t(`difficulty.${hero.difficulty}`)}>
      {[1, 2, 3].map((n) => (
        <View key={n} style={[styles.diffDot, n <= dots && styles.diffDotOn]} />
      ))}
    </View>
  );

  const a11yLabel = `${name}, ${hero.roles.map((r) => t(`roles.${r}`)).join(' / ')}, ${t(`difficulty.${hero.difficulty}`)}`;

  if (variant === 'row') {
    return (
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={a11yLabel}
        accessibilityState={{ selected }}
        style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed, style]}
      >
        <HeroAvatar hero={hero} size={50} />
        <View style={styles.rowBody}>
          <View style={styles.nameLine}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <TierBadge tier={hero.tier} />
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {l(hero.title)}
          </Text>
          <View style={styles.badges}>
            {hero.roles.map((role) => (
              <RoleBadge key={role} role={role} />
            ))}
            {difficulty}
          </View>
        </View>
        {trailing}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={a11yLabel}
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.tile, selected && styles.selected, pressed && styles.pressed, style]}
    >
      <LinearGradient
        colors={[`${roleColors[hero.roles[0] ?? 'fighter']}33`, 'rgba(20,18,34,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.75 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.tileTop}>
        {hero.isMeta ? (
          <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.metaFlag}>
            <Text style={styles.metaText}>{t('ui.meta')}</Text>
          </LinearGradient>
        ) : (
          <View />
        )}
        <TierBadge tier={hero.tier} />
      </View>
      <HeroAvatar hero={hero} size={62} ringColor={hero.isMeta ? colors.goldHighlight : undefined} />
      <Text style={[styles.name, styles.center]} numberOfLines={1}>
        {name}
      </Text>
      {hero.roles[0] ? <RoleBadge role={hero.roles[0]} /> : null}
      {difficulty}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    overflow: 'hidden',
  },
  tileTop: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  rowBody: { flex: 1, gap: spacing.xs },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badges: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  selected: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
  pressed: { backgroundColor: colors.surfaceAlt },
  name: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left', flexShrink: 1 },
  center: { textAlign: 'center' },
  title: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  metaFlag: { borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  metaText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black, letterSpacing: 1 },
  difficulty: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  diffDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  diffDotOn: { backgroundColor: colors.gold },
});
