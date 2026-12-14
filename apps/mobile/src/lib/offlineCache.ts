import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CachedResult<T> {
  data: T;
  /** True when the network failed and the last saved copy was returned instead. */
  stale: boolean;
  savedAt: string;
}

const PREFIX = 'abouelela.cache.v1.';

/**
 * Network-first with an offline fallback: successful fetches are saved, and when the network
 * fails the last saved copy is returned (flagged `stale`). Throws only if nothing was ever saved.
 */
export async function withOfflineCache<T>(key: string, fetcher: () => Promise<T>): Promise<CachedResult<T>> {
  try {
    const data = await fetcher();
    const savedAt = new Date().toISOString();
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify({ data, savedAt })).catch(() => undefined);
    return { data, stale: false, savedAt };
  } catch (error) {
    const raw = await AsyncStorage.getItem(PREFIX + key).catch(() => null);
    if (!raw) throw error;
    const cached = JSON.parse(raw) as { data: T; savedAt: string };
    return { data: cached.data, stale: true, savedAt: cached.savedAt };
  }
}
