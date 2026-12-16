import AsyncStorage from '@react-native-async-storage/async-storage';

import { getSupabaseClient } from '@/lib/supabase';

const CACHE_KEY = 'moba_pro_remote_media_cache_v2';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const STORAGE_PREFIX = 'storage://';

export interface RemoteMediaItem {
  assetKey: string;
  category: 'hero_banner' | 'tournament_banner' | 'academy_cover' | 'promo';
  cdnUrl: string;
  blurhash?: string | null;
  version: number;
}

interface MediaCacheEnvelope {
  fetchedAt: number;
  items: Record<string, RemoteMediaItem>;
}

let memoryCache: Record<string, RemoteMediaItem> | null = null;

/**
 * Resolves `storage://<bucket>/<path>` URIs into public Supabase Storage CDN URLs.
 * Full `https://` URLs are returned as-is.
 */
function resolveRemoteMediaUrl(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  rawUrl: string,
): string {
  if (!rawUrl.startsWith(STORAGE_PREFIX)) {
    return rawUrl;
  }
  const rest = rawUrl.slice(STORAGE_PREFIX.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0 || slashIdx === rest.length - 1) {
    return rawUrl;
  }
  const bucket = rest.slice(0, slashIdx);
  const objectPath = rest.slice(slashIdx + 1);
  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl || rawUrl;
}

/**
 * Hybrid Online/Offline Media Registry:
 * - Small icons (824 WebP hero/item/skill/emblem icons) stay 100% bundled offline inside the APK.
 * - Heavy 16:9 hero banners & seasonal tournament artwork stay online in our Supabase Storage
 *   `public-banners` bucket and are cached locally so the APK stays lightweight and screens load smoothly.
 */
export async function loadRemoteMediaMap(forceRefresh = false): Promise<Record<string, RemoteMediaItem>> {
  if (memoryCache && !forceRefresh) return memoryCache;

  if (!forceRefresh) {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MediaCacheEnvelope;
        if (Date.now() - parsed.fetchedAt < CACHE_TTL_MS) {
          memoryCache = parsed.items;
          return memoryCache;
        }
      }
    } catch {
      // ignore cache errors
    }
  }

  const supabase = getSupabaseClient();
  if (!supabase) return memoryCache ?? {};

  try {
    const { data, error } = await supabase
      .from('remote_media_assets')
      .select('asset_key, category, cdn_url, blurhash, version');
    if (error || !data) return memoryCache ?? {};

    const next: Record<string, RemoteMediaItem> = {};
    for (const row of data) {
      next[String(row.asset_key)] = {
        assetKey: String(row.asset_key),
        category: row.category as RemoteMediaItem['category'],
        cdnUrl: resolveRemoteMediaUrl(supabase, String(row.cdn_url)),
        blurhash: row.blurhash ? String(row.blurhash) : null,
        version: Number(row.version ?? 1),
      };
    }
    memoryCache = next;
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), items: next })).catch(() => {});
    return next;
  } catch {
    return memoryCache ?? {};
  }
}

export function getCachedRemoteMedia(assetKey: string): RemoteMediaItem | null {
  return memoryCache?.[assetKey] ?? null;
}
