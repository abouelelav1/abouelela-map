import type { HeroSkill, Item } from '@abouelela/shared';
import { useMemo } from 'react';

import { useCountersFor, useItemsByIds, useSkillsByIds, useStrongAgainst, type CounterWithHero } from '@/db';

export interface CounterDetails {
  entry: CounterWithHero;
  skills: HeroSkill[];
  items: Item[];
}

/** Counters of a hero, resolved with their key skills and recommended items (offline DB). */
export function useCounterDetails(heroId: string | undefined) {
  const counteredBy = useCountersFor(heroId);
  const strongAgainst = useStrongAgainst(heroId);
  const skillIds = useMemo(() => [...new Set((counteredBy.data ?? []).flatMap((c) => c.counter.keySkillIds))].sort(), [counteredBy.data]);
  const itemIds = useMemo(() => [...new Set((counteredBy.data ?? []).flatMap((c) => c.counter.recommendedItemIds))].sort(), [counteredBy.data]);
  const skills = useSkillsByIds(skillIds);
  const items = useItemsByIds(itemIds);

  const details = useMemo<CounterDetails[]>(() => {
    const skillById = new Map((skills.data ?? []).map((s) => [s.id, s]));
    const itemById = new Map((items.data ?? []).map((i) => [i.id, i]));
    return (counteredBy.data ?? []).map((entry) => ({
      entry,
      skills: entry.counter.keySkillIds.map((id) => skillById.get(id)).filter((s): s is HeroSkill => Boolean(s)),
      items: entry.counter.recommendedItemIds.map((id) => itemById.get(id)).filter((i): i is Item => Boolean(i)),
    }));
  }, [counteredBy.data, skills.data, items.data]);

  return {
    details,
    strongAgainst: strongAgainst.data ?? [],
    isPending: counteredBy.isPending || strongAgainst.isPending,
    isError: counteredBy.isError || strongAgainst.isError,
    refetch: () => {
      void counteredBy.refetch();
      void strongAgainst.refetch();
    },
  };
}
