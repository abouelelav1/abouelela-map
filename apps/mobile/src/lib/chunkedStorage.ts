/** Minimal async key-value store (AsyncStorage, SecureStore). */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** Android Keystore entries are limited to about 2 KB; a Supabase session is longer. */
export const CHUNK_SIZE = 1800;

/**
 * Keeps long values in an encrypted store by splitting them, and moves what an older version left in
 * the plain store. If the encrypted store fails (some phones lose their keys), the player is not
 * logged out in a loop: the value goes to the plain store.
 */
export function createChunkedStorage(secure: KeyValueStore, plain: KeyValueStore): KeyValueStore {
  const count = async (key: string) => Number((await secure.getItem(`${key}.n`)) ?? 0) || 0;
  const clear = async (key: string, from = 0) => {
    const n = await count(key);
    for (let i = from; i < n; i++) await secure.removeItem(`${key}.${i}`);
  };
  const write = async (key: string, value: string) => {
    const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK_SIZE}}`, 'g')) ?? [''];
    await clear(key, parts.length);
    // The count is removed first, so an interrupted write reads as signed out, not as a broken session.
    await secure.removeItem(`${key}.n`);
    for (const [i, part] of parts.entries()) await secure.setItem(`${key}.${i}`, part);
    await secure.setItem(`${key}.n`, String(parts.length));
  };
  return {
    async getItem(key) {
      try {
        const n = await count(key);
        if (n > 0) {
          const parts: string[] = [];
          for (let i = 0; i < n; i++) {
            const part = await secure.getItem(`${key}.${i}`);
            if (part === null) return null;
            parts.push(part);
          }
          return parts.join('');
        }
      } catch {
        return plain.getItem(key);
      }
      const old = await plain.getItem(key);
      if (old !== null) {
        try {
          await write(key, old);
          await plain.removeItem(key);
        } catch {
          // Stays in the plain store; the next write tries again.
        }
      }
      return old;
    },
    async setItem(key, value) {
      try {
        await write(key, value);
        await plain.removeItem(key);
      } catch {
        await plain.setItem(key, value);
      }
    },
    async removeItem(key) {
      await plain.removeItem(key);
      try {
        await clear(key);
        await secure.removeItem(`${key}.n`);
      } catch {
        // Nothing readable is left to remove.
      }
    },
  };
}
