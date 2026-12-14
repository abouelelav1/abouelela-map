import { canonicalJson } from '@abouelela/shared';

import { importDataset, parseDataset } from './importer';
import { getDataInfo } from './repository';
import { SUPPORTED_DATASET_SCHEMA_VERSION } from './schema';
import type { SqlDatabase } from './types';

/** A published snapshot header from Supabase `data_versions`. */
export interface RemoteDataVersion {
  version: number;
  schemaVersion: number;
  gameVersionId: string;
  checksum: string;
}

/** Network + crypto dependencies, injected so the sync logic is testable offline. */
export interface SyncSource {
  fetchLatestVersion(): Promise<RemoteDataVersion | null>;
  fetchPayload(version: number): Promise<unknown>;
  sha256Hex(text: string): Promise<string>;
}

export type SyncResult =
  | { status: 'disabled' }
  | { status: 'up-to-date'; localVersion: number }
  | { status: 'updated'; fromVersion: number; toVersion: number }
  | { status: 'unsupported'; remoteSchemaVersion: number }
  | { status: 'error'; message: string };

/**
 * Pull the newest published dataset if it is newer than the local one.
 * The download is checksum-verified and fully validated before the atomic import,
 * so a bad or partial payload can never corrupt the offline knowledge base.
 */
export async function syncGameData(db: SqlDatabase, source: SyncSource | null): Promise<SyncResult> {
  if (!source) return { status: 'disabled' };
  try {
    const local = await getDataInfo(db);
    const localVersion = local?.dataVersion ?? 0;
    const remote = await source.fetchLatestVersion();
    if (!remote || remote.version <= localVersion) return { status: 'up-to-date', localVersion };
    if (remote.schemaVersion > SUPPORTED_DATASET_SCHEMA_VERSION) {
      return { status: 'unsupported', remoteSchemaVersion: remote.schemaVersion };
    }

    const payload = await source.fetchPayload(remote.version);
    const digest = await source.sha256Hex(canonicalJson(payload));
    if (digest.toLowerCase() !== remote.checksum.toLowerCase()) {
      return { status: 'error', message: `Checksum mismatch for data version ${remote.version}` };
    }

    const dataset = parseDataset(payload);
    if (dataset.meta.dataVersion !== remote.version) {
      return {
        status: 'error',
        message: `Payload declares data version ${dataset.meta.dataVersion}, expected ${remote.version}`,
      };
    }
    await importDataset(db, dataset, { origin: 'remote', schemaVersion: remote.schemaVersion, checksum: remote.checksum });
    return { status: 'updated', fromVersion: localVersion, toVersion: remote.version };
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : String(error) };
  }
}
