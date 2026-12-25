import type { ItemCategory } from '@abouelela/shared';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';

import { useGameData, useGameDb } from './GameDataProvider';
import { gameKeys } from './queryKeys';
import * as repo from './repository';

/**
 * TanStack Query hooks over the offline SQLite knowledge base.
 * Local data never goes stale on its own — a successful sync invalidates ['game'].
 */
const local = { staleTime: Infinity, networkMode: 'always' } as const;

export function useDataInfo() {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.dataInfo(), queryFn: () => repo.getDataInfo(db), ...local });
}

export function useCurrentGameVersion() {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.currentVersion(), queryFn: () => repo.getCurrentGameVersion(db), ...local });
}

export function useHeroes(filters: repo.HeroFilters = {}) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.heroes(filters),
    queryFn: () => repo.getHeroes(db, filters),
    placeholderData: keepPreviousData,
    ...local,
  });
}

export function useFeaturedHeroes(limit = 6) {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.featuredHeroes(limit), queryFn: () => repo.getFeaturedHeroes(db, limit), ...local });
}

export function useHero(id: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.hero(id ?? ''),
    queryFn: () => repo.getHero(db, id ?? ''),
    enabled: Boolean(id),
    ...local,
  });
}

export function useHeroesByIds(ids: readonly string[]) {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.heroesByIds(ids), queryFn: () => repo.getHeroesByIds(db, ids), ...local });
}

export function useHeroSkills(heroId: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.heroSkills(heroId ?? ''),
    queryFn: () => repo.getHeroSkills(db, heroId ?? ''),
    enabled: Boolean(heroId),
    ...local,
  });
}

/** Every skill of every hero: only for screens that need them all. */
export function useAllSkills(enabled = true) {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.allSkills(), queryFn: () => repo.getAllSkills(db), enabled, ...local });
}

export function useSkillsByIds(ids: readonly string[]) {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.skillsByIds(ids), queryFn: () => repo.getSkillsByIds(db, ids), ...local });
}

export function useCountersFor(heroId: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.countersFor(heroId ?? ''),
    queryFn: () => repo.getCountersFor(db, heroId ?? ''),
    enabled: Boolean(heroId),
    ...local,
  });
}

export function useStrongAgainst(heroId: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.strongAgainst(heroId ?? ''),
    queryFn: () => repo.getStrongAgainst(db, heroId ?? ''),
    enabled: Boolean(heroId),
    ...local,
  });
}

export function useAllCounters() {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.allCounters(), queryFn: () => repo.getAllCounters(db), ...local });
}

export function useHeroBuilds(heroId: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.heroBuilds(heroId ?? ''),
    queryFn: () => repo.getBuildsForHero(db, heroId ?? ''),
    enabled: Boolean(heroId),
    ...local,
  });
}

export function useAllBuilds() {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.allBuilds(), queryFn: () => repo.getAllBuilds(db), ...local });
}

export function useBuild(id: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.build(id ?? ''),
    queryFn: () => repo.getBuild(db, id ?? ''),
    enabled: Boolean(id),
    ...local,
  });
}

export function useItems(category?: ItemCategory) {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.items(category), queryFn: () => repo.getItems(db, category), ...local });
}

export function useItem(id: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.item(id ?? ''),
    queryFn: () => repo.getItem(db, id ?? ''),
    enabled: Boolean(id),
    ...local,
  });
}

export function useItemsByIds(ids: readonly string[]) {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.itemsByIds(ids), queryFn: () => repo.getItemsByIds(db, ids), ...local });
}

export function useItemRecipe(id: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.itemRecipe(id ?? ''),
    queryFn: () => repo.getItemRecipe(db, id ?? ''),
    enabled: Boolean(id),
    ...local,
  });
}

export function useEmblems() {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.emblems(), queryFn: () => repo.getEmblems(db), ...local });
}

export function useEmblem(id: string | null | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.emblem(id ?? ''),
    queryFn: () => repo.getEmblem(db, id ?? ''),
    enabled: Boolean(id),
    ...local,
  });
}

export function useBattleSpells() {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.battleSpells(), queryFn: () => repo.getBattleSpells(db), ...local });
}

export function useBattleSpell(id: string | null | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.battleSpell(id ?? ''),
    queryFn: () => repo.getBattleSpell(db, id ?? ''),
    enabled: Boolean(id),
    ...local,
  });
}

export function useLaneGuides() {
  const db = useGameDb();
  return useQuery({ queryKey: gameKeys.laneGuides(), queryFn: () => repo.getLaneGuides(db), ...local });
}

export function useLaneGuide(lane: string | undefined) {
  const db = useGameDb();
  return useQuery({
    queryKey: gameKeys.laneGuide(lane ?? ''),
    queryFn: () => repo.getLaneGuide(db, lane ?? ''),
    enabled: Boolean(lane),
    ...local,
  });
}

export function useGameSearch(query: string) {
  const db = useGameDb();
  const trimmed = query.trim();
  return useQuery({
    queryKey: gameKeys.search(trimmed),
    queryFn: () => repo.searchGameData(db, trimmed),
    enabled: trimmed.length > 0,
    placeholderData: keepPreviousData,
    ...local,
  });
}

/** Manually check for and apply a newer published dataset. */
export function useGameDataSync() {
  const { sync } = useGameData();
  return useMutation({ mutationFn: sync, networkMode: 'always' });
}
