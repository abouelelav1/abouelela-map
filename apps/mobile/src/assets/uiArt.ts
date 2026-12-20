/**
 * Bundled UI artwork for the esports arena (Compete hub, tab bar) and rank badges.
 * Originals are owner-supplied 2048px PNGs, compressed to WebP in apps/mobile/assets/ui/compete/.
 */
import type { RankBadgeKey } from '@/domain/progression/profileExtras';

export const competeArt = {
  draftSwords: require('../../assets/ui/compete/draft-swords.webp'),
  draftStageBg: require('../../assets/ui/compete/draft-stage-bg.webp'),
  trophyArena: require('../../assets/ui/compete/trophy-arena.webp'),
  vsEmblem: require('../../assets/ui/compete/vs-emblem.webp'),
  tabDraftHex: require('../../assets/ui/compete/tab-draft-hex.webp'),
  iconTeams: require('../../assets/ui/compete/icon-teams.webp'),
  iconLfg: require('../../assets/ui/compete/icon-lfg.webp'),
  iconCounters: require('../../assets/ui/compete/icon-counters.webp'),
  iconXp: require('../../assets/ui/compete/icon-xp.webp'),
  iconCompare: require('../../assets/ui/compete/icon-compare.webp'),
  iconSupport: require('../../assets/ui/compete/icon-support.webp'),
  iconNotifications: require('../../assets/ui/compete/icon-notifications.webp'),
  iconSearch: require('../../assets/ui/compete/icon-search.webp'),
} satisfies Record<string, number>;

export const rankBadgeArt: Record<RankBadgeKey, number> = {
  warrior: require('../../assets/ui/compete/rank-warrior.webp'),
  master: require('../../assets/ui/compete/rank-master.webp'),
  grandmaster: require('../../assets/ui/compete/rank-grandmaster.webp'),
  epic: require('../../assets/ui/compete/rank-epic.webp'),
  legend: require('../../assets/ui/compete/rank-legend.webp'),
  mythic: require('../../assets/ui/compete/rank-mythic.webp'),
  mythical_honor: require('../../assets/ui/compete/rank-mythical-honor.webp'),
  mythical_glory: require('../../assets/ui/compete/rank-mythical-glory.webp'),
  mythical_immortal: require('../../assets/ui/compete/rank-mythical-immortal.webp'),
};
