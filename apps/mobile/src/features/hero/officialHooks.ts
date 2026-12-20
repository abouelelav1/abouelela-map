import { useQuery } from '@tanstack/react-query';

import { isSupabaseConfigured } from '@/lib/supabase';
import {
  fetchHeroSkins,
  fetchLatestPatch,
  fetchOfficialHero,
  fetchOfficialIdMap,
  fetchOfficialStats,
  fetchOfficialStatsBoard,
} from '@/services/official/officialService';

const online = isSupabaseConfigured();
const HOUR = 60 * 60 * 1000;

export const officialKeys = {
  hero: (slug: string) => ['official', 'hero', slug] as const,
  ids: ['official', 'ids'] as const,
  stats: (slug: string, rank: number, days: number) => ['official', 'stats', slug, rank, days] as const,
  board: (rank: number, days: number) => ['official', 'board', rank, days] as const,
  patch: ['official', 'patch', 'latest'] as const,
  skins: (slug: string) => ['official', 'skins', slug] as const,
};

export const useOfficialHero = (slug: string | undefined) =>
  useQuery({ queryKey: officialKeys.hero(slug ?? ''), queryFn: () => fetchOfficialHero(slug!), enabled: online && Boolean(slug), staleTime: HOUR });

export const useOfficialIdMap = () => useQuery({ queryKey: officialKeys.ids, queryFn: fetchOfficialIdMap, enabled: online, staleTime: 6 * HOUR });

export const useOfficialStats = (slug: string | undefined, rank: number, days: number) =>
  useQuery({ queryKey: officialKeys.stats(slug ?? '', rank, days), queryFn: () => fetchOfficialStats(slug!, rank, days), enabled: online && Boolean(slug), staleTime: HOUR });

export const useOfficialStatsBoard = (rank = 101, days = 7) =>
  useQuery({ queryKey: officialKeys.board(rank, days), queryFn: () => fetchOfficialStatsBoard(rank, days), enabled: online, staleTime: HOUR });

export const useLatestPatch = () => useQuery({ queryKey: officialKeys.patch, queryFn: fetchLatestPatch, enabled: online, staleTime: HOUR });

export const useHeroSkins = (slug: string | undefined) =>
  useQuery({ queryKey: officialKeys.skins(slug ?? ''), queryFn: () => fetchHeroSkins(slug!), enabled: online && Boolean(slug), staleTime: 6 * HOUR });
