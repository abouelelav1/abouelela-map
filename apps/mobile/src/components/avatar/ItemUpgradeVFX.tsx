import { LinearGradient } from 'expo-linear-gradient';
import { memo, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Polyline, RadialGradient, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/AppText';
import { shimmerMs } from '@/domain/cosmetics/evolution';
import { boltFlash, boltPoints, upgradeEffects } from '@/domain/cosmetics/upgrade';
import { colors, fontWeight, gradients } from '@/theme';

import { useDecorAllowed, useLoop } from './motion';
import { Particles } from './Particles';

interface ItemUpgradeVFXProps {
  /** 0 = no upgrade, 10 = MAX. */
  level: number;
  /** Colour of the item's rarity or stage. */
  color: string;
  width: number;
  height: number;
  /** `figure` leaves out the sweep and the badge, which only suit a box. */
  variant?: 'item' | 'figure';
  children: ReactNode;
}

/** Growing effects round a piece of gear or the whole character, by upgrade level. */
export const ItemUpgradeVFX = memo(function ItemUpgradeVFX({ level, color, width, height, variant = 'item', children }: ItemUpgradeVFXProps) {
  const fx = upgradeEffects(level);
  const isItem = variant === 'item';
  return (
    <View style={{ width, height }}>
      {fx.glow > 0 ? <Glow color={fx.max ? colors.goldHighlight : color} strength={fx.glow} boxed={isItem} width={width} height={height} /> : null}
      {fx.max && !isItem ? <Halo width={width} height={height} boxed={false} /> : null}
      {children}
      <View style={[StyleSheet.absoluteFill, isItem && styles.clip]} pointerEvents="none">
        {isItem && fx.shimmer > 0 ? <Shimmer strength={fx.shimmer} durationMs={shimmerMs(level)} width={width} height={height} /> : null}
        {fx.sparks > 0 ? <Particles kind="sparks" color={color} width={width} height={height} count={isItem ? fx.sparks : fx.sparks * 2} /> : null}
        {fx.bolts > 0 ? <Bolts count={fx.bolts} color={color} width={width} height={height} /> : null}
      </View>
      {fx.max && isItem ? <Halo width={width} height={height} boxed /> : null}
      {isItem && level > 0 ? <UpgradeBadge level={level} max={fx.max} /> : null}
    </View>
  );
});

function Shimmer({ strength, durationMs, width, height }: { strength: number; durationMs: number; width: number; height: number }) {
  const loop = useLoop(durationMs, useDecorAllowed());
  // The light crosses in the first half of the loop, then rests.
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: -width + Math.min(1, loop.value * 2) * width * 2.2 }, { rotate: '20deg' }] }));
  return (
    <Animated.View style={[styles.sweep, { width: width * 0.5, height: height * 1.6, top: -height * 0.3 }, sweep]}>
      <LinearGradient colors={['rgba(255,255,255,0)', `rgba(255,255,255,${(strength * 0.55).toFixed(2)})`, 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function Glow({ color, strength, boxed, width, height }: { color: string; strength: number; boxed: boolean; width: number; height: number }) {
  const id = `ug${useId().replace(/:/g, '')}`;
  const swing = useLoop(1100, useDecorAllowed(), true);
  const pulse = useAnimatedStyle(() => ({ opacity: strength * (0.45 + swing.value * 0.55) }));
  if (boxed) return <Animated.View style={[StyleSheet.absoluteFill, styles.box, { boxShadow: `0px 0px ${Math.round(8 + strength * 10)}px 2px ${color}` }, pulse]} pointerEvents="none" />;
  return (
    <Animated.View renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, pulse]} pointerEvents="none">
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.6} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

export function Bolts({ count, color, width, height }: { count: number; color: string; width: number; height: number }) {
  const loop = useLoop(1700, useDecorAllowed());
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Bolt key={i} index={i} count={count} color={color} width={width} height={height} loop={loop} />
      ))}
    </>
  );
}

function Bolt({ index, count, color, width, height, loop }: { index: number; count: number; color: string; width: number; height: number; loop: SharedValue<number> }) {
  const flash = useAnimatedStyle(() => ({ opacity: boltFlash(loop.value, index, count) }));
  const points = boltPoints(index);
  // The box is stretched to the size, so a big one needs a thinner line.
  const line = Math.min(1, 90 / width);
  return (
    <Animated.View renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, flash]}>
      <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Polyline points={points} fill="none" stroke={color} strokeWidth={5 * line} strokeOpacity={0.45} strokeLinejoin="round" />
        <Polyline points={points} fill="none" stroke="#FFFFFF" strokeWidth={1.6 * line} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}

/** Steady gold ring for MAX: it turns, but never fades. */
function Halo({ width, height, boxed }: { width: number; height: number; boxed: boolean }) {
  const loop = useLoop(9000, useDecorAllowed());
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${loop.value * 360}deg` }] }));
  const size = boxed ? Math.max(width, height) * 1.34 : width;
  return (
    <Animated.View renderToHardwareTextureAndroid style={[styles.halo, { width: size, height: size, left: (width - size) / 2, top: (height - size) / 2 }, spin]} pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={48} fill="none" stroke={colors.goldHighlight} strokeOpacity={0.9} strokeWidth={boxed ? 1.6 : 0.8} strokeDasharray="22 6 4 6" />
        <Circle cx={50} cy={50} r={48} fill="none" stroke={colors.goldHighlight} strokeOpacity={0.22} strokeWidth={boxed ? 4 : 3} />
      </Svg>
    </Animated.View>
  );
}

export function UpgradeBadge({ level, max }: { level: number; max: boolean }) {
  return max ? (
    <LinearGradient colors={gradients.forgedGold} style={[styles.badge, styles.badgeMax]}>
      <Text numeric style={[styles.badgeText, styles.badgeTextMax]}>
        MAX
      </Text>
    </LinearGradient>
  ) : (
    <View style={styles.badge}>
      <Text numeric style={styles.badgeText}>
        +{level}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', borderRadius: 4 },
  box: { borderRadius: 4 },
  sweep: { position: 'absolute', left: 0 },
  halo: { position: 'absolute' },
  badge: { position: 'absolute', top: -5, right: -6, minWidth: 22, paddingHorizontal: 4, borderRadius: 3, borderWidth: 1, borderColor: colors.goldHighlight, backgroundColor: '#0C0D11', alignItems: 'center' },
  badgeMax: { boxShadow: `0px 0px 10px ${colors.goldHighlight}` },
  badgeText: { color: colors.goldHighlight, fontSize: 11, lineHeight: 14, fontWeight: fontWeight.bold },
  badgeTextMax: { color: '#0C0D11' },
});
