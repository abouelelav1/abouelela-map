import type { ItemCategory } from '@abouelela/shared';

import type { HeroFilters } from './repository';

/** All offline game-knowledge queries live under ['game'] so a sync can invalidate them at once. */
export const gameKeys = {
  all: ['game'] as const,
  dataInfo: () => [...gameKeys.all, 'data-info'] as const,
  currentVersion: () => [...gameKeys.all, 'current-version'] as const,
  heroes: (filters: HeroFilters = {}) => [...gameKeys.all, 'heroes', filters] as const,
  featuredHeroes: (limit: number) => [...gameKeys.all, 'heroes', 'featured', limit] as const,
  hero: (id: string) => [...gameKeys.all, 'hero', id] as const,
  heroesByIds: (ids: readonly string[]) => [...gameKeys.all, 'heroes', 'by-ids', ids] as const,
  heroSkills: (id: string) => [...gameKeys.all, 'hero', id, 'skills'] as const,
  skillsByIds: (ids: readonly string[]) => [...gameKeys.all, 'skills', 'by-ids', ids] as const,
  allSkills: () => [...gameKeys.all, 'skills', 'all'] as const,
  countersFor: (id: string) => [...gameKeys.all, 'hero', id, 'countered-by'] as const,
  strongAgainst: (id: string) => [...gameKeys.all, 'hero', id, 'strong-against'] as const,
  allCounters: () => [...gameKeys.all, 'counters'] as const,
  heroBuilds: (id: string) => [...gameKeys.all, 'hero', id, 'builds'] as const,
  build: (id: string) => [...gameKeys.all, 'build', id] as const,
  items: (category?: ItemCategory) => [...gameKeys.all, 'items', category ?? 'all'] as const,
  item: (id: string) => [...gameKeys.all, 'item', id] as const,
  itemsByIds: (ids: readonly string[]) => [...gameKeys.all, 'items', 'by-ids', ids] as const,
  itemRecipe: (id: string) => [...gameKeys.all, 'item', id, 'recipe'] as const,
  emblems: () => [...gameKeys.all, 'emblems'] as const,
  emblem: (id: string) => [...gameKeys.all, 'emblem', id] as const,
  battleSpells: () => [...gameKeys.all, 'battle-spells'] as const,
  allBuilds: () => [...gameKeys.all, 'all-builds'] as const,
  laneGuides: () => [...gameKeys.all, 'lane-guides'] as const,
  laneGuide: (lane: string) => [...gameKeys.all, 'lane-guide', lane] as const,
  battleSpell: (id: string) => [...gameKeys.all, 'battle-spell', id] as const,
  search: (query: string) => [...gameKeys.all, 'search', query] as const,
};
