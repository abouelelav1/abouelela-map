/** The dashboard's sections, in their groups. Used by the sidebar and the path at the top. */
export const NAV_GROUPS = [
  { key: 'content', ar: 'المحتوى واللعب', en: 'Content and play', items: ['missions', 'achievements', 'shop', 'community', 'challenges', 'arcade', 'tournaments'] },
  { key: 'follow', ar: 'المتابعة والدعم', en: 'Follow-up and support', items: ['analytics', 'users', 'verifications', 'reports', 'support', 'notifications'] },
  { key: 'data', ar: 'داتا اللعبة', en: 'Game data', items: ['heroes', 'items', 'counters', 'builds', 'matches', 'official', 'snapshots'] },
  { key: 'system', ar: 'الإدارة والنظام', en: 'System', items: ['payments', 'audit'] },
] as const;

export type NavKey = 'overview' | (typeof NAV_GROUPS)[number]['items'][number];
export const hrefOf = (key: NavKey): string => (key === 'overview' ? '/' : `/${key}`);

/** The section an address belongs to; its sub-pages count too. */
export function sectionOf(pathname: string): { group: (typeof NAV_GROUPS)[number] | null; key: NavKey } {
  const first = pathname.split('/')[1] ?? '';
  for (const group of NAV_GROUPS) for (const key of group.items) if (key === first) return { group, key };
  return { group: null, key: 'overview' };
}
