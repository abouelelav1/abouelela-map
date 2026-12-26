import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { BookOpen, GraduationCap, ListOrdered, Newspaper, UserRoundCog, type LucideIcon } from 'lucide-react-native';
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
import { colors, fontWeight, spacing, tactical } from '@/theme';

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
const Drawn = ({ icon: Icon, size }: { icon: LucideIcon; size: number }) => <Icon size={size * 0.78} color={colors.goldHighlight} strokeWidth={1.8} />;
const DRAWN: Partial<Record<SectionKey, (size: number) => ReactNode>> = {
  coach: (size) => <CoachAvatar size={size} />,
  lessons: (size) => <Drawn icon={GraduationCap} size={size} />,
  arcade: (size) => <ArenaIcon name="gamepad" size={size} />,
  academy: (size) => <ForgedIcon name="academy" size={size} />,
  meta: (size) => <ArenaIcon name="reaction" size={size} />,
  tiers: (size) => <Drawn icon={ListOrdered} size={size} />,
  patch: (size) => <Drawn icon={Newspaper} size={size} />,
  setup: (size) => <Drawn icon={UserRoundCog} size={size} />,
  guide: (size) => <Drawn icon={BookOpen} size={size} />,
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

/** A door to a section, in the list of all sections. */
export function SectionTile({ name }: { name: SectionKey }) {
  const { locale } = useLocale();
  const section = sectionOf(name);
  if (!section) return null;
  return (
    <TacticalFrame cut={10} hazard={false} ornaments={false} style={styles.small} contentStyle={styles.smallContent} onPress={() => router.push(section.href as Href)} accessibilityLabel={section[locale]}>
      <SectionIcon name={name} size={40} />
      <Text style={styles.smallTitle} numberOfLines={2}>
        {section[locale]}
      </Text>
    </TacticalFrame>
  );
}

const styles = StyleSheet.create({
  iconBox: { alignItems: 'center', justifyContent: 'center' },
  small: { width: '23%', flexGrow: 1 },
  smallContent: { minHeight: 104, alignItems: 'center', paddingVertical: spacing.md, paddingHorizontal: 4, gap: spacing.xs },
  smallTitle: { color: colors.text, fontSize: 12, fontWeight: fontWeight.bold, textAlign: 'center' },
});
