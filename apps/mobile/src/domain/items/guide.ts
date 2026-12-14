import { normalizeSearchText, type Item, type ItemCategory } from '@abouelela/shared';

/** Items-guide tabs (ref 04): jungle and roam items share one tab. */
export const ITEM_GUIDE_TABS = ['attack', 'magic', 'defense', 'movement', 'jungle_roam'] as const;
export type ItemGuideTab = (typeof ITEM_GUIDE_TABS)[number];

export const categoriesForTab = (tab: ItemGuideTab): ItemCategory[] => (tab === 'jungle_roam' ? ['jungle', 'roam'] : [tab]);

export type ItemSort = 'tier' | 'price_asc' | 'price_desc';

export interface ItemGuideFilters {
  tab: ItemGuideTab;
  tiers?: readonly number[];
  sort?: ItemSort;
  /** Arabic/English search; when set it searches every tab. */
  query?: string;
}

export function matchesItemQuery(item: Pick<Item, 'name' | 'passive'>, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const haystack = normalizeSearchText([item.name.en, item.name.ar, item.passive?.name.en ?? '', item.passive?.name.ar ?? ''].join(' '));
  return haystack.includes(q);
}

/** Items for a guide tab: final (tier 3) items first by default, then by price. */
export function itemsForGuide(items: readonly Item[], filters: ItemGuideFilters): Item[] {
  const categories = categoriesForTab(filters.tab);
  const sort = filters.sort ?? 'tier';
  const searching = Boolean(filters.query?.trim());
  return items
    .filter((i) => (searching ? matchesItemQuery(i, filters.query!) : categories.includes(i.category)))
    .filter((i) => !filters.tiers?.length || filters.tiers.includes(i.tier))
    .sort((a, b) => {
      if (sort === 'price_asc') return a.price - b.price || a.id.localeCompare(b.id);
      if (sort === 'price_desc') return b.price - a.price || a.id.localeCompare(b.id);
      return b.tier - a.tier || b.price - a.price || a.id.localeCompare(b.id);
    });
}

export interface RecipeCost {
  /** Sum of component prices × quantities. */
  componentsTotal: number;
  /** Gold paid on top of the components to combine them (never negative). */
  combineCost: number;
}

export function recipeCost(item: Pick<Item, 'price'>, components: readonly { item: Pick<Item, 'price'>; quantity: number }[]): RecipeCost {
  const componentsTotal = components.reduce((sum, c) => sum + c.item.price * c.quantity, 0);
  return { componentsTotal, combineCost: Math.max(0, item.price - componentsTotal) };
}

export interface UpgradeNode {
  itemId: string;
  quantity: number;
  children: UpgradeNode[];
}

/**
 * Full build-from tree for an item (components of components…), from the flat
 * `item_components` table. Cycles in bad data are cut instead of recursing forever.
 */
export function upgradeTree(
  itemId: string,
  components: readonly { itemId: string; componentItemId: string; quantity: number }[],
  seen: ReadonlySet<string> = new Set(),
): UpgradeNode[] {
  if (seen.has(itemId)) return [];
  const nextSeen = new Set(seen).add(itemId);
  return components
    .filter((c) => c.itemId === itemId && !nextSeen.has(c.componentItemId))
    .map((c) => ({ itemId: c.componentItemId, quantity: c.quantity, children: upgradeTree(c.componentItemId, components, nextSeen) }));
}
