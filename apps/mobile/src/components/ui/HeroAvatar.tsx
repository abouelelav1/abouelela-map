import type { Hero } from '@abouelela/shared';
import { StyleSheet, View } from 'react-native';

import { colors, roleColors } from '@/theme';

import { GlowRing } from './GlowRing';
import { HeroArtwork } from './HeroArtwork';
import { RoleIcon } from './RoleIcon';

interface HeroAvatarProps {
  hero: Pick<Hero, 'id' | 'name' | 'roles'> & { imageUrl?: string | null };
  size?: number;
  /** Glowing gradient frame (default) — turn off in dense lists. */
  glow?: boolean;
  /** Ring colour override (e.g. gold for the selected / featured hero). */
  ringColor?: string;
  /** Shows the primary role icon as a badge above the portrait (counter screen layout). */
  showRoleBadge?: boolean;
}

/**
 * Circular hero portrait: glowing SVG ring around layered `HeroArtwork` (licensed image or SVG art).
 * (Hero portraits come from the bundled game icon pack — Moonton IP, credited in the in-app disclaimer.)
 */
export function HeroAvatar({ hero, size = 56, glow = true, ringColor, showRoleBadge = false }: HeroAvatarProps) {
  const primary = hero.roles[0] ?? 'fighter';
  const secondary = hero.roles[1] ?? primary;
  const color = roleColors[primary];
  const badge = Math.max(18, Math.round(size * 0.34));

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.wrap}>
      <GlowRing size={size} color={ringColor ?? color} colorEnd={ringColor ? colors.gold : roleColors[secondary]} glow={glow}>
        <HeroArtwork hero={hero} width={size} height={size} />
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
  roleBadge: { position: 'absolute', alignSelf: 'center' },
});
