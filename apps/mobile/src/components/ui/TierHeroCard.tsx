import type { Hero } from '@abouelela/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { useLocalized } from '@/hooks/useLocalized';
import { fontSize, gradients, spacing, tactical, tierGlow, colors } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

import { Text } from './AppText';
import { HeroAvatar } from './HeroAvatar';
import { chamferPoints } from './TacticalFrame';

/** Chamfered gunmetal hero tile with a border and glow in its tier colour (heroes grid). */
export function TierHeroCard({ hero, onPress }: { hero: Hero; onPress: () => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const glow = hero.tier ? tierGlow[hero.tier] : tierGlow.none;
  const name = l(hero.name);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${hero.roles.map((r) => t(`roles.${r}`)).join(' / ')}${hero.tier ? `, Tier ${hero.tier}` : ''}`}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={({ pressed }) => [styles.card, { shadowColor: glow }, pressed && styles.pressed]}
    >
      {size.w > 0 ? (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={`tier-${hero.id}`} x1="0" y1="0" x2="0" y2="1">
              {gradients.gunmetal.map((c, i) => (
                <Stop key={c + i} offset={`${(i / (gradients.gunmetal.length - 1)) * 100}%`} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Polygon points={chamferPoints(size.w, size.h, 10, 1)} fill={`url(#tier-${hero.id})`} stroke={glow} strokeWidth={hero.tier === 'S' ? 2 : 1.5} />
        </Svg>
      ) : null}
      <HeroAvatar hero={hero} size={58} glow={hero.tier === 'S'} />
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.tierRow}>
        <View style={[styles.tierPill, { borderColor: glow }]}>
          <Text style={[styles.tierText, { color: glow }]}>{hero.tier ? `TIER ${hero.tier}` : '—'}</Text>
        </View>
        {hero.isMeta ? <Text style={styles.meta}>META</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    gap: spacing.xs,
    minHeight: 132,
    shadowOpacity: 0.55,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  name: { color: colors.text, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '700'), lineHeight: 20 },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tierPill: { paddingHorizontal: 6, borderWidth: 1, backgroundColor: tactical.gunmetalDeep },
  tierText: { fontSize: 10, fontFamily: fontFamilyFor('rajdhani', '700') },
  meta: { color: tactical.goldBright, fontSize: 9, fontFamily: fontFamilyFor('rajdhani', '700') },
});
