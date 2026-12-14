import type { Hero } from '@abouelela/shared';
import { StyleSheet, Text, View } from 'react-native';

import { useLocalized } from '@/hooks/useLocalized';
import { stripDirectionMarks } from '@/lib/rtl';
import { colors, fontWeight, roleColors } from '@/theme';

interface HeroAvatarProps {
  hero: Pick<Hero, 'name' | 'roles'>;
  size?: number;
}

/**
 * Monogram portrait tinted with the hero's primary role colour.
 * (Official hero artwork is Moonton IP and is not bundled with this independent app.)
 */
export function HeroAvatar({ hero, size = 56 }: HeroAvatarProps) {
  const l = useLocalized();
  const primary = hero.roles[0] ?? 'fighter';
  const secondary = hero.roles[1] ?? primary;
  const color = roleColors[primary];
  const name = stripDirectionMarks(l(hero.name));
  const initials = name.slice(0, 2).toUpperCase();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2, borderColor: color, backgroundColor: `${roleColors[secondary]}22` },
      ]}
    >
      <View style={[styles.inner, { borderRadius: size / 2, backgroundColor: `${color}33` }]}>
        <Text style={[styles.initials, { fontSize: size * 0.34, color }]}>{initials}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2, padding: 3, backgroundColor: colors.surfaceAlt },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  initials: { fontWeight: fontWeight.black, letterSpacing: 0.5 },
});
