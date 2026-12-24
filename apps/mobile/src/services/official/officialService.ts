import {
  parsePatchChanges,
  parseStatsRow,
  storagePublicUrl,
  type HeroSkin,
  type OfficialHero,
  type OfficialHeroStats,
  type PatchChange,
} from '@/domain/official/stats';
import { getSupabaseClient, getSupabaseUrl } from '@/lib/supabase';

export const SKINS_BUCKET = 'hero-skins';

export const skinImageUrl = (path: string | null | undefined) => storagePublicUrl(getSupabaseUrl(), SKINS_BUCKET, path);

function db() {
  const c = getSupabaseClient();
  if (!c) throw new Error('offline');
  return c;
}

export async function fetchOfficialHero(slug: string): Promise<OfficialHero | null> {
  const { data, error } = await db().from('official_heroes').select('official_id, slug, name, lore, specialities, ability, relations, synced_at').eq('slug', slug).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const rel = (data.relations ?? {}) as Record<string, { description?: string; officialIds?: unknown[] }>;
  const relations: OfficialHero['relations'] = {};
  for (const k of ['strong', 'weak', 'assist'] as const) {
    const r = rel[k];
    if (r) relations[k] = { description: String(r.description ?? ''), officialIds: (r.officialIds ?? []).map(Number).filter((n) => n > 0) };
  }
  return {
    officialId: Number(data.official_id),
    slug: String(data.slug),
    name: String(data.name),
    lore: typeof data.lore === 'string' ? data.lore : null,
    specialities: Array.isArray(data.specialities) ? data.specialities.map(String) : [],
    ability: Array.isArray(data.ability) ? data.ability.map((v: unknown) => (v === null ? null : Number(v))) : [],
    relations,
    syncedAt: String(data.synced_at ?? ''),
  };
}

/** Official id → app slug for every synced hero (to resolve relation lists). */
export async function fetchOfficialIdMap(): Promise<Record<number, string>> {
  const { data, error } = await db().from('official_heroes').select('official_id, slug');
  if (error) throw new Error(error.message);
  const out: Record<number, string> = {};
  for (const r of data ?? []) out[Number(r.official_id)] = String(r.slug);
  return out;
}

export async function fetchOfficialStats(slug: string, bigrank: number, windowDays: number): Promise<OfficialHeroStats | null> {
  const { data, error } = await db().from('official_hero_stats').select('*').eq('slug', slug).eq('bigrank', bigrank).eq('window_days', windowDays).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? parseStatsRow(data as Record<string, unknown>) : null;
}

/** All heroes' stats for one rank/window (tier lists, showcase win rates). */
export async function fetchOfficialStatsBoard(bigrank: number, windowDays: number): Promise<OfficialHeroStats[]> {
  const { data, error } = await db()
    .from('official_hero_stats')
    .select('slug, bigrank, window_days, win_rate, pick_rate, ban_rate, synced_at')
    .eq('bigrank', bigrank)
    .eq('window_days', windowDays);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => parseStatsRow(r as Record<string, unknown>));
}

/** Every hero's official matchups and best teammates for one rank/window (draft assistant). */
export async function fetchOfficialMatchupBoard(bigrank: number, windowDays: number): Promise<OfficialHeroStats[]> {
  const { data, error } = await db()
    .from('official_hero_stats')
    .select('slug, bigrank, window_days, counters_top, counters_bottom, teammates_top, synced_at')
    .eq('bigrank', bigrank)
    .eq('window_days', windowDays);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => parseStatsRow(r as Record<string, unknown>));
}

export async function fetchLatestPatch(): Promise<{ version: string; publishedAt: string | null; changes: PatchChange[] } | null> {
  const { data, error } = await db().from('official_patches').select('version, published_at, hero_changes').order('published_at', { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { version: String(data.version), publishedAt: data.published_at ? String(data.published_at) : null, changes: parsePatchChanges(data.hero_changes) };
}

export async function fetchHeroSkins(slug: string): Promise<HeroSkin[]> {
  const { data, error } = await db().from('hero_skins').select('id, hero_slug, name, tier, price, card_path, hd_path, sort_order').eq('hero_slug', slug).order('sort_order');
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: Number(r.id),
    heroSlug: String(r.hero_slug),
    name: String(r.name),
    tier: String(r.tier),
    price: r.price ? String(r.price) : null,
    cardPath: r.card_path ? String(r.card_path) : null,
    hdPath: r.hd_path ? String(r.hd_path) : null,
    sortOrder: Number(r.sort_order ?? 0),
  }));
}
