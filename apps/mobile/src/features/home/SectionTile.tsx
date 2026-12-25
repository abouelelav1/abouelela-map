import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { gameAsset, type AssetSource } from '@/assets';
import { competeArt, kineticArt } from '@/assets/uiArt';
import { Text } from '@/components/ui/AppText';
import { ForgedIcon } from '@/components/ui/ForgedIcon';
import { TacticalFrame } from '@/components/ui/TacticalFrame';
import { sectionOf, type SectionKey } from '@/domain/navigation/sections';
import { ArenaIcon } from '@/features/arcade/art';
import { CoachAvatar } from '@/features/coach/parts';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

/** 3D art keeps its own outline; a square game icon is cut round. */
const PICTURES: Partial<Record<SectionKey, () => AssetSource | null>> = {
  draft: () => competeArt.vsEmblem,
  community: () => kineticArt.tabHome,
  heroes: () => kineticArt.tabHeroes,
  items: () => kineticArt.items,
  builds: () => kineticArt.builds,
  counters: () => competeArt.iconCounters,
  compare: () => competeArt.iconCompare,
  tournaments: () => competeArt.trophyArena,
  teams: () => competeArt.iconTeams,
  lfg: () => competeArt.iconLfg,
  missions: () => competeArt.iconXp,
  cosmetics: () => kineticArt.styleShop,
  stores: () => kineticArt.partners,
  profile: () => kineticArt.playerCard,
  verify: () => kineticArt.verified,
  notifications: () => competeArt.iconNotifications,
  search: () => competeArt.iconSearch,
  support: () => competeArt.iconSupport,
  settings: () => kineticArt.settings,
  emblems: () => gameAsset('emblems', 'mage-emblem'),
};
const ROUND: Partial<Record<SectionKey, () => AssetSource | null>> = {
  spells: () => gameAsset('spells', 'flicker'),
  retri: () => gameAsset('spells', 'retribution'),
};
const DRAWN: Partial<Record<SectionKey, (size: number) => ReactNode>> = {
  coach: (size) => <CoachAvatar size={size} />,
  arcade: (size) => <ArenaIcon name="gamepad" size={size} />,
  academy: (size) => <ForgedIcon name="academy" size={size} />,
  lanes: (size) => <ForgedIcon name="lanes" size={size} />,
  leaderboard: (size) => <ForgedIcon name="leaderboard" size={size} />,
  achievements: (size) => <ForgedIcon name="achievements" size={size} />,
};

/** Every section's icon in the same square box, whatever its source. */
export const SectionIcon = memo(function SectionIcon({ name, size }: { name: SectionKey; size: number }) {
  const round = ROUND[name]?.();
  const picture = round ?? PICTURES[name]?.();
  return (
    <View style={[styles.iconBox, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {picture ? (
        <Image source={picture} style={[{ width: size, height: size }, round ? { borderRadius: size / 2, borderWidth: 1.5, borderColor: tactical.goldEdge } : null]} contentFit={round ? 'cover' : 'contain'} accessible={false} />
      ) : (
        DRAWN[name]?.(size)
      )}
    </View>
  );
});

/** A door to a section. `note` makes the big tile of Home; without it, the small one. */
export function SectionTile({ name, note }: { name: SectionKey; note?: string }) {
  const { locale } = useLocale();
  const section = sectionOf(name);
  if (!section) return null;
  const big = note !== undefined;
  return (
    <TacticalFrame
      cut={big ? 12 : 10}
      hazard={false}
      ornaments={big}
      style={big ? styles.big : styles.small}
      contentStyle={big ? styles.bigContent : styles.smallContent}
      onPress={() => router.push(section.href as Href)}
      accessibilityLabel={big ? `${section[locale]}, ${note}` : section[locale]}
    >
      <SectionIcon name={name} size={big ? 52 : 40} />
      <Text style={big ? styles.bigTitle : styles.smallTitle} numberOfLines={big ? 1 : 2}>
        {section[locale]}
      </Text>
      {big ? (
        <Text style={styles.note} numberOfLines={2}>
          {note}
        </Text>
      ) : null}
    </TacticalFrame>
  );
}

const styles = StyleSheet.create({
  iconBox: { alignItems: 'center', justifyContent: 'center' },
  big: { flexBasis: '47%', flexGrow: 1 },
  bigContent: { padding: spacing.md, gap: spacing.xs, minHeight: 150 },
  bigTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left', marginTop: spacing.xs },
  note: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  small: { width: '23%', flexGrow: 1 },
  smallContent: { minHeight: 104, alignItems: 'center', paddingVertical: spacing.md, paddingHorizontal: 4, gap: spacing.xs },
  smallTitle: { color: colors.text, fontSize: 12, fontWeight: fontWeight.bold, textAlign: 'center' },
});
