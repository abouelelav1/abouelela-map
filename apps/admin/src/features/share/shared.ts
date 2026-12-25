/** What a shared link shows. Only things anyone can already see in the app as a guest. */
import seed from '@abouelela/shared/seed/mlbb-seed.json';

export type SharedKind = 'hero' | 'player' | 'post';
export interface SharedThing {
  title: string;
  text: string;
  /** Address inside the app. */
  app: string;
  /** Hero slug, for the picture. */
  hero?: string;
}

interface PlayerRow {
  display_name: string;
  level: number;
  achievements: number;
}

export const isSharedKind = (v: string): v is SharedKind => v === 'hero' || v === 'player' || v === 'post';

export function sharedHero(id: string): SharedThing | null {
  const hero = seed.heroes.find((h) => h.id === id);
  return hero ? { title: `${hero.name.ar} · ${hero.name.en}`, text: hero.overview?.ar ?? hero.title.ar, app: `mobapro://hero/${hero.id}`, hero: hero.id } : null;
}

export function sharedPlayer(number: string, row: PlayerRow | null): SharedThing | null {
  if (!row || !/^\d{1,12}$/.test(number)) return null;
  return { title: row.display_name, text: `مستوى ${row.level} · ${row.achievements} إنجاز`, app: `mobapro://player/${number}` };
}

/** The post itself is not copied here: it may be hidden or removed later. */
export const sharedPost = (id: string): SharedThing => ({ title: 'منشور في مجتمع MOBA PRO', text: 'افتحه في التطبيق عشان تشوفه وتعلّق عليه.', app: `mobapro://community/${id}` });
