/** Finished drills per hero, as kept on the phone. */
export type DrillsDone = Record<string, string[]>;

export function parseDrillsDone(raw: unknown): DrillsDone {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).flatMap(([hero, ids]) => (Array.isArray(ids) ? [[hero, [...new Set(ids.filter((x): x is string => typeof x === 'string'))]]] : [])),
  );
}

export function withDrill(all: DrillsDone, heroId: string, drillId: string, done: boolean): DrillsDone {
  const rest = (all[heroId] ?? []).filter((id) => id !== drillId);
  return { ...all, [heroId]: done ? [...rest, drillId] : rest };
}
