import { DIFFICULTIES, HERO_ROLES, SKILL_SLOTS, normalizeSearchText, type Difficulty, type HeroRole, type Lane } from '@abouelela/shared';

import type { Localized } from '@/lib/forms';

import type { Tier } from './heroForm';

/** One line of the heroes table (a narrow select of `public.heroes` + skill count). */
export interface HeroListItem {
  id: string;
  name: Localized;
  title: Localized;
  roles: HeroRole[];
  lanes: Lane[];
  difficulty: Difficulty;
  tier: Tier | null;
  isMeta: boolean;
  isPublished: boolean;
  deletedAt: string | null;
  updatedAt: string;
  gameVersionId: string;
  skillCount: number;
}

export type HeroStatus = 'published' | 'draft' | 'deleted';
export const HERO_STATUSES: readonly HeroStatus[] = ['published', 'draft', 'deleted'];
export const SKILLS_PER_HERO = SKILL_SLOTS.length;

export function heroStatus(h: Pick<HeroListItem, 'isPublished' | 'deletedAt'>): HeroStatus {
  if (h.deletedAt) return 'deleted';
  return h.isPublished ? 'published' : 'draft';
}

export interface HeroFilters {
  q: string;
  role: HeroRole | null;
  difficulty: Difficulty | null;
  /** `active` = published + draft (the default view); deleted heroes only show when asked for. */
  status: HeroStatus | 'active' | 'all';
  incomplete: boolean;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? '';

/** URL search params → filters; unknown values fall back to defaults (never throw on a hand-edited URL). */
export function parseHeroFilters(params: Record<string, string | string[] | undefined>): HeroFilters {
  const role = one(params.role);
  const difficulty = one(params.difficulty);
  const status = one(params.status);
  return {
    q: one(params.q).slice(0, 60),
    role: (HERO_ROLES as readonly string[]).includes(role) ? (role as HeroRole) : null,
    difficulty: (DIFFICULTIES as readonly string[]).includes(difficulty) ? (difficulty as Difficulty) : null,
    status: (['published', 'draft', 'deleted', 'all'] as const).find((s) => s === status) ?? 'active',
    incomplete: one(params.incomplete) === '1',
  };
}

export function hasActiveFilters(f: HeroFilters): boolean {
  return Boolean(f.q || f.role || f.difficulty || f.incomplete || f.status !== 'active');
}

/** Arabic-aware search over id, both names and both titles (hamza / taa marbuta / diacritics insensitive). */
export function matchesQuery(h: Pick<HeroListItem, 'id' | 'name' | 'title'>, q: string): boolean {
  const needle = normalizeSearchText(q);
  if (!needle) return true;
  const hay = normalizeSearchText([h.id.replace(/-/g, ' '), h.name.en, h.name.ar, h.title.en, h.title.ar].join(' '));
  return needle.split(' ').every((word) => hay.includes(word));
}

export function filterHeroes(items: readonly HeroListItem[], f: HeroFilters): HeroListItem[] {
  return items
    .filter((h) => {
      const status = heroStatus(h);
      if (f.status === 'active' && status === 'deleted') return false;
      if (f.status !== 'active' && f.status !== 'all' && status !== f.status) return false;
      if (f.role && !h.roles.includes(f.role)) return false;
      if (f.difficulty && h.difficulty !== f.difficulty) return false;
      if (f.incomplete && h.skillCount >= SKILLS_PER_HERO) return false;
      return matchesQuery(h, f.q);
    })
    .sort((a, b) => a.name.en.localeCompare(b.name.en, 'en'));
}

export interface HeroStats {
  total: number;
  published: number;
  draft: number;
  deleted: number;
  missingSkills: number;
  meta: number;
}

export function heroStats(items: readonly HeroListItem[]): HeroStats {
  const stats: HeroStats = { total: 0, published: 0, draft: 0, deleted: 0, missingSkills: 0, meta: 0 };
  for (const h of items) {
    const status = heroStatus(h);
    stats[status] += 1;
    if (status === 'deleted') continue;
    stats.total += 1;
    if (h.skillCount < SKILLS_PER_HERO) stats.missingSkills += 1;
    if (h.isMeta) stats.meta += 1;
  }
  return stats;
}
