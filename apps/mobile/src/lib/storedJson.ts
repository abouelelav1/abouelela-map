/**
 * Parse JSON that was read back from device storage.
 *
 * Values in AsyncStorage were written by a previous app run, possibly by an older or
 * incompatible version, and a partial write can leave truncated text behind. Callers use
 * these as caches or queues, so a corrupt entry must degrade to `fallback` instead of
 * throwing into whatever happened to be restoring state at the time.
 */
export function parseStoredJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
