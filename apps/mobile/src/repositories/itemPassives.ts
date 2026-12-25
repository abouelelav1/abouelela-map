import type { Item } from '@abouelela/shared';
import raw from '@abouelela/shared/seed/item-passives.json';

type Text = { ar: string; en: string };
const OURS: ReadonlyMap<string, Text> = new Map((raw as { items: { id: string; text: Text }[] }).items.map((x) => [x.id, x.text]));

/** What an item's passive does. Where the game data has no text, our own words, without numbers. */
export const passiveText = (item: Pick<Item, 'id' | 'passive'>): Text | null => (item.passive ? (item.passive.description ?? OURS.get(item.id) ?? null) : null);
