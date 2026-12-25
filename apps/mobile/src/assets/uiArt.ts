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

/** Kinetic design system art (tab dock, quick pods, profile shortcuts). */
export const kineticArt = {
  tabHome: require('../../assets/ui/kinetic/tab-home.webp'),
  tabHeroes: require('../../assets/ui/kinetic/tab-heroes.webp'),
  tabCompete: require('../../assets/ui/kinetic/tab-compete.webp'),
  tabProfile: require('../../assets/ui/kinetic/tab-profile.webp'),
  items: require('../../assets/ui/kinetic/icon-items.webp'),
  builds: require('../../assets/ui/kinetic/icon-builds.webp'),
  verified: require('../../assets/ui/kinetic/icon-verified.webp'),
  streak: require('../../assets/ui/kinetic/icon-streak.webp'),
  styleShop: require('../../assets/ui/kinetic/icon-style-shop.webp'),
  partners: require('../../assets/ui/kinetic/icon-partners.webp'),
  playerCard: require('../../assets/ui/kinetic/icon-player-card.webp'),
  settings: require('../../assets/ui/kinetic/icon-settings.webp'),
} satisfies Record<string, number>;

/** Owner-made transparent pop-out art for the Home hero showcase, in showcase order. */
export const heroPopArt: Record<string, number> = {
  argus: require('../../assets/ui/kinetic/hero-argus.webp'),
  aldous: require('../../assets/ui/kinetic/hero-aldous.webp'),
  aamon: require('../../assets/ui/kinetic/hero-aamon.webp'),
  selena: require('../../assets/ui/kinetic/hero-selena.webp'),
  gusion: require('../../assets/ui/kinetic/hero-gusion.webp'),
  akai: require('../../assets/ui/kinetic/hero-akai.webp'),
};

/** The Home lobby: the empty arena and the three mode posters (owner pack, no text on them). */
export const homeLobbyArt = {
  stadium: require('../../assets/home_lobby/lobby_stadium_bg.jpg'),
  coach: require('../../assets/home_lobby/card_ai_coach.jpg'),
  arcade: require('../../assets/home_lobby/card_minigames.jpg'),
  community: require('../../assets/home_lobby/card_community.jpg'),
} satisfies Record<string, number>;

/** Pictures of the sample community posts, by their `imagePath`. */
export const communitySampleArt: Record<string, number> = {
  'tank-heals': require('../../assets/ui/community/sample-tank-heals.webp'),
  'lord-chat': require('../../assets/ui/community/sample-lord-chat.webp'),
};
