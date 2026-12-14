import type { Hero } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { useLocalized } from '@/hooks/useLocalized';
import { stripDirectionMarks } from '@/lib/rtl';
import { colors, fontWeight, roleColors } from '@/theme';

import { GlowRing } from './GlowRing';
import { RoleIcon } from './RoleIcon';

interface HeroAvatarProps {
  hero: Pick<Hero, 'name' | 'roles'>;
  size?: number;
  /** Glowing gradient frame (default) — turn off in dense lists. */
  glow?: boolean;
  /** Ring colour override (e.g. gold for the selected / featured hero). */
  ringColor?: string;
  /** Shows the primary role icon as a badge above the portrait (counter screen layout). */
  showRoleBadge?: boolean;
}

/**
 * Circular hero portrait: glowing SVG ring + role-tinted gradient monogram.
 * (Official hero artwork is Moonton IP and is not bundled with this independent app.)
 */
export function HeroAvatar({ hero, size = 56, glow = true, ringColor, showRoleBadge = false }: HeroAvatarProps) {
  const l = useLocalized();
  const primary = hero.roles[0] ?? 'fighter';
  const secondary = hero.roles[1] ?? primary;
  const color = roleColors[primary];
  const initials = stripDirectionMarks(l(hero.name)).slice(0, 2).toUpperCase();
  const badge = Math.max(18, Math.round(size * 0.34));

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.wrap}>
      <GlowRing size={size} color={ringColor ?? color} colorEnd={ringColor ? colors.gold : roleColors[secondary]} glow={glow}>
        <LinearGradient
          colors={[`${color}55`, `${roleColors[secondary]}22`, colors.background]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={styles.fill}
        >
          <Text style={[styles.initials, { fontSize: size * 0.32, color }]}>{initials}</Text>
        </LinearGradient>
      </GlowRing>
      {showRoleBadge ? (
        <View style={[styles.roleBadge, { top: -badge * 0.35 }]}>
          <RoleIcon role={primary} size={badge} badge />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  initials: { fontWeight: fontWeight.black, letterSpacing: 0.5 },
  roleBadge: { position: 'absolute', alignSelf: 'center' },
});
