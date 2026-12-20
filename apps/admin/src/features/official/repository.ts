import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

export interface OfficialOverview {
  heroes: number;
  statsRows: number;
  lastSyncedAt: string | null;
  failedRequests: number;
  patches: { version: string; title: string; publishedAt: string | null; heroCount: number }[];
}

export async function loadOfficialOverview(db: SupabaseClient): Promise<OfficialOverview> {
  const [heroes, stats, last, failed, patches] = await Promise.all([
    db.from('official_heroes').select('official_id', { count: 'exact', head: true }),
    db.from('official_hero_stats').select('slug', { count: 'exact', head: true }),
    db.from('official_hero_stats').select('synced_at').order('synced_at', { ascending: false }).limit(1).maybeSingle(),
    db.from('official_sync_requests').select('id', { count: 'exact', head: true }).not('error', 'is', null),
    db.from('official_patches').select('version, title, published_at, hero_changes').order('published_at', { ascending: false, nullsFirst: false }).limit(8),
  ]);
  return {
    heroes: heroes.count ?? 0,
    statsRows: stats.count ?? 0,
    lastSyncedAt: (last.data?.synced_at as string | undefined) ?? null,
    failedRequests: failed.count ?? 0,
    patches: (patches.data ?? []).map((p) => ({
      version: String(p.version),
      title: String(p.title),
      publishedAt: p.published_at ? String(p.published_at) : null,
      heroCount: Array.isArray(p.hero_changes) ? p.hero_changes.length : 0,
    })),
  };
}
