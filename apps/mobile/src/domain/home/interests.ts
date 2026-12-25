export const MAX_HEROES = 6;

/** Adds or removes a hero; a full list drops the oldest choice instead of refusing the new one. */
export function toggleHero(heroes: readonly string[], id: string): string[] {
  if (heroes.includes(id)) return heroes.filter((h) => h !== id);
  return [...heroes, id].slice(-MAX_HEROES);
}
