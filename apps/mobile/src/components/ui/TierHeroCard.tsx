import type { Hero } from '@abouelela/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Polygon, RadialGradient, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { patchMetaBadge } from '@/domain/heroes/radar';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, roleColors, tactical, tierGlow } from '@/theme';
import { fontFamilyFor } from '@/theme/typography';

import { Text } from './AppText';
import { HeroArtwork } from './HeroArtwork';
import { chamferPoints } from './TacticalFrame';

const DEPTH = 6;
const CUT = 12;

/**
 * 3D hero tile for the heroes grid: an extruded chamfered card in the hero's tier colour, tilted
 * back in perspective, with the portrait standing on a lit plinth. Pressing straightens and lifts
 * it. Meta heroes get a corner ribbon stamped with the patch they are meta in.
 */
export function TierHeroCard({ hero, onPress }: { hero: Hero; onPress: () => void }) {
  const { t } = useTranslation();
  const l = useLocalized();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const tier = hero.tier;
  const edge = tier ? tierGlow[tier] : tierGlow.none;
  const role = roleColors[hero.roles[0] ?? 'fighter'];
  const name = l(hero.name);
  const meta = patchMetaBadge(hero);
  const press = useSharedValue(0);
  const tilt = useAnimatedStyle(() => ({
    transform: [
      { perspective: 700 },
      { rotateX: `${10 - press.value * 10}deg` },
      { translateY: -press.value * 4 },
      { scale: 1 + press.value * 0.04 },
    ],
  }));

  const w = size.w;
  const h = size.h;
  const art = Math.max(0, Math.min(96, w - 26));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => (press.value = withSpring(1, { damping: 14, stiffness: 220 }))}
      onPressOut={() => (press.value = withSpring(0, { damping: 14, stiffness: 180 }))}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${hero.roles.map((r) => t(`roles.${r}`)).join(' / ')}${tier ? `, Tier ${tier}` : ''}${meta ? `, ${meta}` : ''}`}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={styles.hit}
    >
      <Animated.View style={[styles.card, tilt, { shadowColor: edge }]}>
        {w > 0 ? (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <LinearGradient id={`face-${hero.id}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#221D3D" />
                <Stop offset="0.6" stopColor={tactical.gunmetal} />
                <Stop offset="1" stopColor={tactical.gunmetalDeep} />
              </LinearGradient>
              <RadialGradient id={`stage-${hero.id}`} cx="50%" cy="42%" r="55%">
                <Stop offset="0" stopColor={role} stopOpacity={0.45} />
                <Stop offset="1" stopColor={role} stopOpacity={0} />
              </RadialGradient>
              <LinearGradient id={`gloss-${hero.id}`} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
                <Stop offset="0.35" stopColor="#FFFFFF" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {/* Extruded side (depth) */}
            <Polygon points={chamferPoints(w, h - DEPTH, CUT, 0).split(' ').map((p) => { const [x, y] = p.split(',').map(Number); return `${x},${(y ?? 0) + DEPTH}`; }).join(' ')} fill={edge} fillOpacity={0.35} />
            {/* Face */}
            <Polygon points={chamferPoints(w, h - DEPTH, CUT, 1)} fill={`url(#face-${hero.id})`} stroke={edge} strokeWidth={tier === 'S' ? 2 : 1.5} />
            <Ellipse cx={w / 2} cy={(h - DEPTH) * 0.42} rx={w * 0.46} ry={(h - DEPTH) * 0.36} fill={`url(#stage-${hero.id})`} />
            {/* Plinth under the portrait */}
            <Ellipse cx={w / 2} cy={14 + art * 0.92} rx={art * 0.42} ry={7} fill={edge} fillOpacity={0.35} />
            <Ellipse cx={w / 2} cy={14 + art * 0.92} rx={art * 0.3} ry={4} fill="#FFFFFF" fillOpacity={0.18} />
            <Polygon points={chamferPoints(w, h - DEPTH, CUT, 3)} fill={`url(#gloss-${hero.id})`} />
          </Svg>
        ) : null}

        <View style={[styles.portrait, { width: art, height: art, borderColor: `${edge}AA` }]}>
          {art > 0 ? <HeroArtwork hero={hero} width={art - 4} height={art - 4} shape="circle" /> : null}
        </View>

        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={[styles.tierPill, { borderColor: edge }]}>
          <Text style={[styles.tierText, { color: edge }]}>{tier ? `TIER ${tier}` : '—'}</Text>
        </View>

        {meta ? (
          <View style={styles.ribbonWrap} pointerEvents="none">
            <View style={styles.ribbon}>
              <Text style={styles.ribbonText} numberOfLines={1}>
                {meta}
              </Text>
            </View>
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { paddingTop: 4 },
  card: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 12 + DEPTH,
    paddingHorizontal: 4,
    gap: 4,
    minHeight: 170,
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  portrait: { borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', maxWidth: 96, maxHeight: 96 },
  name: { color: colors.text, fontSize: fontSize.sm, fontFamily: fontFamilyFor('cairo', '800'), lineHeight: 20, marginTop: 4 },
  tierPill: { paddingHorizontal: 8, borderWidth: 1, backgroundColor: tactical.gunmetalDeep, transform: [{ skewX: '-12deg' }] },
  tierText: { fontSize: 10, fontFamily: fontFamilyFor('rajdhani', '700') },
  ribbonWrap: { position: 'absolute', top: 0, left: 0, width: 74, height: 74, overflow: 'hidden', direction: 'ltr' },
  ribbon: {
    position: 'absolute',
    top: 14,
    left: -26,
    width: 110,
    paddingVertical: 2,
    backgroundColor: tactical.goldBright,
    transform: [{ rotate: '-45deg' }],
    alignItems: 'center',
  },
  ribbonText: { color: '#1A1205', fontSize: 8, fontFamily: fontFamilyFor('rajdhani', '700') },
});
