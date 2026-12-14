import * as Crypto from 'expo-crypto';

import { getSupabaseClient } from '@/lib/supabase';

import type { RemoteDataVersion, SyncSource } from './sync';

/** Supabase-backed sync source, or `null` when the app is built without Supabase config. */
export function createSupabaseSyncSource(): SyncSource | null {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  return {
    async fetchLatestVersion(): Promise<RemoteDataVersion | null> {
      const { data, error } = await supabase
        .from('data_versions')
        .select('version, schema_version, game_version_id, checksum')
        .eq('is_published', true)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        version: data.version as number,
        schemaVersion: data.schema_version as number,
        gameVersionId: data.game_version_id as string,
        checksum: data.checksum as string,
      };
    },
    async fetchPayload(version: number): Promise<unknown> {
      const { data, error } = await supabase
        .from('data_versions')
        .select('payload')
        .eq('version', version)
        .eq('is_published', true)
        .single();
      if (error) throw new Error(error.message);
      return (data as { payload: unknown }).payload;
    },
    sha256Hex: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
  };
}
