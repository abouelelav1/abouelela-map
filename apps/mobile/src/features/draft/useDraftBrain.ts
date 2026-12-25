import type { Hero, HeroCounter } from '@abouelela/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { DraftThinker, SIMULATIONS, type SmartReport } from '@/domain/draft/brain';
import type { DraftState } from '@/domain/draft/engine';
import {
  MATCHUP_DAYS,
  MATCHUP_RANK,
  RATE_DAYS,
  RATE_RANK,
  buildDraftMeta,
  mergeOfficialStats,
  parseSnapshot,
  type DraftMeta,
  type DraftStats,
} from '@/domain/draft/meta';
import { withOfflineCache } from '@/lib/offlineCache';
import { isSupabaseConfigured } from '@/lib/supabase';
import { fetchOfficialMatchupBoard, fetchOfficialStatsBoard } from '@/services/official/officialService';

/** Fewer rows than this means a half-finished sync; the saved or bundled numbers are better. */
const MIN_ROWS = 100;
const SLICE = 100;

async function fetchDraftStats(): Promise<DraftStats> {
  const [rates, matchups] = await Promise.all([fetchOfficialStatsBoard(RATE_RANK, RATE_DAYS), fetchOfficialMatchupBoard(MATCHUP_RANK, MATCHUP_DAYS)]);
  const stats = mergeOfficialStats(rates, matchups);
  if (stats.rows.length < MIN_ROWS || matchups.length < MIN_ROWS) throw new Error('incomplete_stats');
  return stats;
}

const bundled = parseSnapshot();

/** The draft brain for the current draft: official statistics (live, then saved, then bundled) + simulations. */
export function useDraftBrain(heroes: readonly Hero[] | undefined, counters: readonly HeroCounter[] | undefined, state: DraftState): { report: SmartReport | null; meta: DraftMeta | null; syncedAt: string } {
  const live = useQuery({
    queryKey: ['official', 'draft-stats'],
    queryFn: () => withOfflineCache('draft-stats', fetchDraftStats),
    enabled: isSupabaseConfigured(),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  // A saved copy can be older than the one bundled with a newer app.
  const saved = live.data?.data;
  const stats = saved && Date.parse(saved.syncedAt) >= Date.parse(bundled.syncedAt) ? saved : bundled;
  const meta = useMemo(() => (heroes?.length && counters ? buildDraftMeta(heroes, counters, stats) : null), [heroes, counters, stats]);
  const [report, setReport] = useState<SmartReport | null>(null);

  const { allies, enemies, bans, enemyBans } = state;
  useEffect(() => {
    if (!meta) return;
    let timer: ReturnType<typeof setTimeout>;
    let thinker: DraftThinker | null = null;
    // Each slice yields to the screen, so taps and animations stay smooth while it thinks.
    const step = () => {
      thinker ??= new DraftThinker(meta, { allies, enemies, bans, enemyBans });
      thinker.think(SLICE);
      const done = thinker.played >= SIMULATIONS;
      if (done || thinker.played <= SLICE * 2) setReport(thinker.report());
      if (!done) timer = setTimeout(step, 0);
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [meta, allies, enemies, bans, enemyBans]);

  return { report, meta, syncedAt: stats.syncedAt };
}
