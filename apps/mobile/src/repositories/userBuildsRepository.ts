import { buildSchema, type Build } from '@abouelela/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';

/** A player's own build, stored on the device and optionally mirrored to their account. */
export interface SavedBuild {
  build: Build;
  savedAt: string;
  /** Last time it reached Supabase; null = only on this device (guest, offline or failed). */
  syncedAt: string | null;
  isPublic: boolean;
}

/** Validates one stored entry; anything malformed is dropped instead of crashing the screen. */
function parseEntry(entry: unknown): SavedBuild | null {
  if (!entry || typeof entry !== 'object') return null;
  const e = entry as Record<string, unknown>;
  const build = buildSchema.safeParse(e.build);
  if (!build.success || typeof e.savedAt !== 'string') return null;
  return {
    build: build.data,
    savedAt: e.savedAt,
    syncedAt: typeof e.syncedAt === 'string' ? e.syncedAt : null,
    isPublic: e.isPublic === true,
  };
}

const KEY = 'abouelela.my-builds.v1';
const MAX_BUILDS = 200;

export interface UserBuildsRepository {
  list(): Promise<SavedBuild[]>;
  get(id: string): Promise<SavedBuild | null>;
  /** Saves locally first (never lost offline), then tries the account when signed in. */
  save(build: Build, options: { isPublic: boolean; userId: string | null }): Promise<SavedBuild>;
  remove(id: string, userId: string | null): Promise<void>;
  /** Retries builds that never reached the account (call when signed in and online). */
  syncPending(userId: string): Promise<number>;
}

async function readAll(): Promise<SavedBuild[]> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown[];
    // Skip (don't crash on) entries written by an incompatible older version.
    return parsed.map(parseEntry).filter((e): e is SavedBuild => e !== null);
  } catch {
    return [];
  }
}

const writeAll = (builds: SavedBuild[]) => AsyncStorage.setItem(KEY, JSON.stringify(builds.slice(0, MAX_BUILDS)));

export class LocalFirstUserBuildsRepository implements UserBuildsRepository {
  constructor(private readonly client: SupabaseClient | null) {}

  async list(): Promise<SavedBuild[]> {
    return (await readAll()).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }

  async get(id: string): Promise<SavedBuild | null> {
    return (await readAll()).find((b) => b.build.id === id) ?? null;
  }

  async save(build: Build, options: { isPublic: boolean; userId: string | null }): Promise<SavedBuild> {
    const entry: SavedBuild = { build, savedAt: new Date().toISOString(), syncedAt: null, isPublic: options.isPublic };
    await this.upsertLocal(entry);
    if (options.userId && this.client) {
      try {
        await this.push(entry);
        entry.syncedAt = new Date().toISOString();
        await this.upsertLocal(entry);
      } catch {
        // Stays local; syncPending() retries later.
      }
    }
    return entry;
  }

  async remove(id: string, userId: string | null): Promise<void> {
    const all = await readAll();
    const entry = all.find((b) => b.build.id === id);
    await writeAll(all.filter((b) => b.build.id !== id));
    if (entry?.syncedAt && userId && this.client) {
      const { error } = await this.client.rpc('delete_my_build', { p_build_id: id });
      if (error) throw new Error(error.message);
    }
  }

  async syncPending(userId: string): Promise<number> {
    if (!this.client || !userId) return 0;
    let synced = 0;
    for (const entry of (await readAll()).filter((b) => !b.syncedAt)) {
      try {
        await this.push(entry);
        await this.upsertLocal({ ...entry, syncedAt: new Date().toISOString() });
        synced += 1;
      } catch {
        break; // offline — try again next time
      }
    }
    return synced;
  }

  private async push(entry: SavedBuild) {
    const { error } = await this.client!.rpc('save_my_build', { p_build: entry.build, p_is_public: entry.isPublic });
    if (error) throw new Error(error.message);
  }

  private async upsertLocal(entry: SavedBuild) {
    const all = await readAll();
    await writeAll([entry, ...all.filter((b) => b.build.id !== entry.build.id)]);
  }
}
