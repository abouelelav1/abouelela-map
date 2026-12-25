/** Official Mobile Legends data (mobilelegends.com) as stored by the sync (migration 030). */

export const OFFICIAL_RANKS = [
  { id: 101, ar: 'كل الرانكات', en: 'All ranks' },
  { id: 5, ar: 'Epic', en: 'Epic' },
  { id: 6, ar: 'Legend', en: 'Legend' },
  { id: 7, ar: 'Mythic', en: 'Mythic' },
  { id: 8, ar: 'Mythical Honor', en: 'Mythical Honor' },
  { id: 9, ar: 'Mythical Glory+', en: 'Mythical Glory+' },
] as const;
export type OfficialRankId = (typeof OFFICIAL_RANKS)[number]['id'];

export const OFFICIAL_WINDOWS = [
  { days: 1, ar: 'آخر يوم', en: 'Past day' },
  { days: 7, ar: 'آخر 7 أيام', en: 'Past 7 days' },
  { days: 30, ar: 'آخر 30 يوم', en: 'Past 30 days' },
] as const;
export type OfficialWindow = (typeof OFFICIAL_WINDOWS)[number]['days'];

/** How a skin is got, in the player's language. The source writes it in English only. */
export function skinPriceText(price: string, isAr: boolean): string {
  if (!isAr) return price;
  const event = /^Obtained via the MLBB\s*[×xX]\s*(.+?) event$/.exec(price) ?? /^MLBB\s*[×xX]\s*(.+?) Collab Events?$/.exec(price);
  if (event) return `إيفنت ${event[1]}`;
  const star = /^([\d/]+) StarLight (?:Reward|Member)$/.exec(price);
  if (star) return `ستارلايت ${star[1]}`;
  const season = /^Season (\d+)$/.exec(price);
  if (season) return `هدية موسم ${season[1]}`;
  if (price === 'Limited-time Event') return 'إيفنت لفترة محدودة';
  return price.replace(/ or /g, ' أو ');
}

export interface MatchupEntry {
  officialId: number;
  slug: string | null;
  delta: number;
  winRate: number;
}

export interface OfficialHeroStats {
  slug: string;
  bigrank: number;
  windowDays: number;
  winRate: number | null;
  pickRate: number | null;
  banRate: number | null;
  countersTop: MatchupEntry[];
  countersBottom: MatchupEntry[];
  teammatesTop: MatchupEntry[];
  teammatesBottom: MatchupEntry[];
  syncedAt: string;
}

export interface OfficialRelation {
  description: string;
  officialIds: number[];
}

export interface OfficialHero {
  officialId: number;
  slug: string;
  name: string;
  lore: string | null;
  specialities: string[];
  /** durability, offense, ability effects, difficulty (0–100) */
  ability: (number | null)[];
  relations: Partial<Record<'strong' | 'weak' | 'assist', OfficialRelation>>;
  syncedAt: string;
}

export interface PatchChange {
  name: string;
  slug: string;
  direction: 'buff' | 'nerf' | 'adjust';
  lines: string[];
}

export interface HeroSkin {
  id: number;
  heroSlug: string;
  name: string;
  tier: string;
  price: string | null;
  cardPath: string | null;
  hdPath: string | null;
  sortOrder: number;
}

const num = (v: unknown): number | null => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

export function parseMatchups(raw: unknown): MatchupEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      return {
        officialId: Number(o.officialId ?? 0),
        slug: typeof o.slug === 'string' && o.slug ? o.slug : null,
        delta: num(o.delta) ?? 0,
        winRate: num(o.winRate) ?? 0,
      };
    })
    .filter((m) => m.officialId > 0);
}

export function parseStatsRow(r: Record<string, unknown>): OfficialHeroStats {
  return {
    slug: String(r.slug ?? ''),
    bigrank: Number(r.bigrank ?? 101),
    windowDays: Number(r.window_days ?? 7),
    winRate: num(r.win_rate),
    pickRate: num(r.pick_rate),
    banRate: num(r.ban_rate),
    countersTop: parseMatchups(r.counters_top),
    countersBottom: parseMatchups(r.counters_bottom),
    teammatesTop: parseMatchups(r.teammates_top),
    teammatesBottom: parseMatchups(r.teammates_bottom),
    syncedAt: String(r.synced_at ?? ''),
  };
}

/** 0.530676 → "53.07%"; null → "—". */
export function formatRate(rate: number | null | undefined, digits = 2): string {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return '—';
  return `${(rate * 100).toFixed(digits)}%`;
}

/** Win-rate delta as the site's score: 0.0423 → "+4.23". */
export function formatDelta(delta: number): string {
  const v = delta * 100;
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
}

export function patchChangeFor(changes: readonly PatchChange[], slug: string): PatchChange | null {
  return changes.find((c) => c.slug === slug) ?? null;
}

/** Which skills went up, down or changed, from the headings of the official notes: "[Skill 1] (↑)". */
export interface PatchSummary {
  buff: string[];
  nerf: string[];
  adjust: string[];
}
export function patchSummary(lines: readonly string[]): PatchSummary {
  const out: PatchSummary = { buff: [], nerf: [], adjust: [] };
  for (const line of lines) {
    const m = /^\[(.+?)\]\s*\(([↑↓~])\)/.exec(line.trim());
    if (m) out[m[2] === '↑' ? 'buff' : m[2] === '↓' ? 'nerf' : 'adjust'].push(m[1]!);
  }
  return out;
}
/** "Skill 1" → "المهارة 1"; a name we do not know stays as the official notes write it. */
export function patchPartAr(part: string): string {
  const skill = /^Skill (\d)$/i.exec(part);
  if (skill) return `المهارة ${skill[1]}`;
  return { passive: 'الباسيف', ultimate: 'الألتميت', attributes: 'الأرقام الأساسية', 'base attributes': 'الأرقام الأساسية', 'basic attack': 'الضربة العادية' }[part.toLowerCase()] ?? part;
}
/** One Arabic line per kind of change, e.g. "تقوية: المهارة 1، الألتميت". */
export function patchSummaryAr(lines: readonly string[]): string[] {
  const s = patchSummary(lines);
  return ([['تقوية', s.buff], ['إضعاف', s.nerf], ['تعديل', s.adjust]] as const).filter(([, parts]) => parts.length).map(([name, parts]) => `${name}: ${parts.map(patchPartAr).join('، ')}`);
}

export function parsePatchChanges(raw: unknown): PatchChange[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => (c ?? {}) as Record<string, unknown>)
    .filter((c) => typeof c.slug === 'string')
    .map((c) => ({
      name: String(c.name ?? c.slug),
      slug: String(c.slug),
      direction: c.direction === 'buff' || c.direction === 'nerf' ? c.direction : 'adjust',
      lines: Array.isArray(c.lines) ? c.lines.map(String) : [],
    }));
}

/** Skin tiers, highest first, with the colours used on the skin cards. */
export const SKIN_TIERS: Record<string, { rank: number; color: string; ar: string }> = {
  Supreme: { rank: 7, color: '#F43F5E', ar: 'سوبريم' },
  Grand: { rank: 6, color: '#FBBF24', ar: 'جراند' },
  Exquisite: { rank: 5, color: '#C084FC', ar: 'إكسكويزيت' },
  Deluxe: { rank: 4, color: '#60A5FA', ar: 'ديلوكس' },
  Exceptional: { rank: 3, color: '#34D399', ar: 'إكسيبشنال' },
  Common: { rank: 2, color: '#94A3B8', ar: 'عادي' },
  Default: { rank: 1, color: '#64748B', ar: 'الافتراضي' },
};

export function skinTier(tier: string) {
  return SKIN_TIERS[tier] ?? { rank: 0, color: '#94A3B8', ar: tier };
}

/** Default first, then by the catalogue order. */
export function sortSkins(skins: readonly HeroSkin[]): HeroSkin[] {
  return [...skins].sort((a, b) => (a.tier === 'Default' ? -1 : b.tier === 'Default' ? 1 : a.sortOrder - b.sortOrder));
}

/**
 * Recolours (the game's "painted" skins) have the id `6<base id><n>`. Many share the picture of the
 * skin they recolour, so listing them as separate skins looks like the same skin repeated.
 */
export interface SkinGroup {
  skin: HeroSkin;
  recolours: HeroSkin[];
}

export function groupSkins(skins: readonly HeroSkin[]): SkinGroup[] {
  const ids = new Set(skins.map((s) => s.id));
  const baseOf = (s: HeroSkin): number | null => {
    const m = /^6(\d{4,})\d$/.exec(String(s.id));
    const base = m ? Number(m[1]) : null;
    return base !== null && ids.has(base) ? base : null;
  };
  const recolours = new Map<number, HeroSkin[]>();
  const groups: SkinGroup[] = [];
  for (const skin of sortSkins(skins)) {
    const base = baseOf(skin);
    if (base === null) {
      groups.push({ skin, recolours: [] });
    } else {
      recolours.set(base, [...(recolours.get(base) ?? []), skin]);
    }
  }
  return groups.map((g) => ({ ...g, recolours: recolours.get(g.skin.id) ?? [] }));
}

/** Public Storage URL for a bucket path. */
export function storagePublicUrl(supabaseUrl: string | null | undefined, bucket: string, path: string | null | undefined): string | null {
  if (!supabaseUrl || !path) return null;
  return `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
}
