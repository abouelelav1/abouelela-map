import { buildSchema, type Build, type Item, type Lane, type SkillUpgradeSlot } from '@abouelela/shared';

export const BUILD_SLOTS = 6;
export const MAX_TITLE = 60;
export const MAX_NOTES = 500;

/** Editable build in the creator. Item slots can be empty while editing. */
export interface BuildDraft {
  id: string;
  heroId: string | null;
  title: string;
  notes: string;
  lane: Lane | null;
  emblemId: string | null;
  emblemTalentIds: string[];
  battleSpellId: string | null;
  itemIds: (string | null)[];
  spareItemIds: string[];
  skillPriority: SkillUpgradeSlot[];
}

export type DraftIssue =
  | 'hero_required'
  | 'title_required'
  | 'title_too_long'
  | 'notes_too_long'
  | 'items_incomplete'
  | 'duplicate_items'
  | 'too_many_boots'
  | 'spare_in_core';

export function emptyDraft(id: string, heroId: string | null = null): BuildDraft {
  return {
    id,
    heroId,
    title: '',
    notes: '',
    lane: null,
    emblemId: null,
    emblemTalentIds: [],
    battleSpellId: null,
    itemIds: Array.from({ length: BUILD_SLOTS }, () => null),
    spareItemIds: [],
    skillPriority: [],
  };
}

/** Starts a draft from an existing build ("customize"), keeping or replacing the id. */
export function draftFromBuild(build: Build, id: string, locale: 'ar' | 'en'): BuildDraft {
  return {
    id,
    heroId: build.heroId,
    title: build.title[locale],
    notes: build.notes?.[locale] ?? '',
    lane: build.lane,
    emblemId: build.emblemId,
    emblemTalentIds: [...build.emblemTalentIds],
    battleSpellId: build.battleSpellId,
    itemIds: [...build.itemIds],
    spareItemIds: [...build.spareItemIds],
    skillPriority: [...build.skillPriority],
  };
}

/** Everything that blocks saving, in display order. Boots = movement items. */
export function validateDraft(draft: BuildDraft, itemsById: ReadonlyMap<string, Pick<Item, 'id' | 'category'>>): DraftIssue[] {
  const issues: DraftIssue[] = [];
  if (!draft.heroId) issues.push('hero_required');
  const title = draft.title.trim();
  if (!title) issues.push('title_required');
  if (title.length > MAX_TITLE) issues.push('title_too_long');
  if (draft.notes.trim().length > MAX_NOTES) issues.push('notes_too_long');
  const filled = draft.itemIds.filter((id): id is string => Boolean(id));
  if (filled.length < BUILD_SLOTS) issues.push('items_incomplete');
  if (new Set(filled).size !== filled.length) issues.push('duplicate_items');
  if (filled.filter((id) => itemsById.get(id)?.category === 'movement').length > 1) issues.push('too_many_boots');
  if (draft.spareItemIds.some((id) => filled.includes(id))) issues.push('spare_in_core');
  return issues;
}

/** Converts a valid draft to a community `Build` (validated by the shared schema). */
export function draftToBuild(draft: BuildDraft, gameVersionId: string): Build {
  const title = draft.title.trim();
  const notes = draft.notes.trim();
  return buildSchema.parse({
    id: draft.id,
    heroId: draft.heroId,
    title: { en: title, ar: title },
    notes: notes ? { en: notes, ar: notes } : null,
    lane: draft.lane,
    emblemId: draft.emblemId,
    emblemTalentIds: draft.emblemTalentIds,
    battleSpellId: draft.battleSpellId,
    itemIds: draft.itemIds,
    spareItemIds: draft.spareItemIds,
    skillPriority: draft.skillPriority,
    dataSource: 'community',
    gameVersionId,
  });
}

export const buildCost = (itemIds: readonly (string | null)[], itemsById: ReadonlyMap<string, Pick<Item, 'price'>>) =>
  itemIds.reduce((sum, id) => sum + (id ? (itemsById.get(id)?.price ?? 0) : 0), 0);

/** Places an item in the first empty slot (or a given slot); returns a new array. */
export function placeItem(itemIds: readonly (string | null)[], itemId: string, slot?: number): (string | null)[] {
  const next = [...itemIds];
  const target = slot ?? next.findIndex((id) => id === null);
  if (target < 0 || target >= BUILD_SLOTS) return next;
  next[target] = itemId;
  return next;
}

/** Moves a slot one step (−1 = earlier, +1 = later). */
export function moveItem(itemIds: readonly (string | null)[], slot: number, delta: -1 | 1): (string | null)[] {
  const target = slot + delta;
  if (target < 0 || target >= itemIds.length) return [...itemIds];
  const next = [...itemIds];
  [next[slot], next[target]] = [next[target]!, next[slot]!];
  return next;
}

/** One talent per tier: picking a talent replaces any other talent of the same tier. */
export function toggleTalent(current: readonly string[], talentId: string, tierOf: (id: string) => number | undefined): string[] {
  if (current.includes(talentId)) return current.filter((id) => id !== talentId);
  const tier = tierOf(talentId);
  return [...current.filter((id) => tierOf(id) !== tier), talentId];
}
