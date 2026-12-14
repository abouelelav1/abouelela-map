import type { GameDataset } from '@abouelela/shared';

import { importDataset, parseDataset } from './importer';
import { getDataInfo } from './repository';
import { migrate } from './schema';
import type { SqlDatabase } from './types';

export interface BootstrapResult {
  /** True when the bundled seed was (re)imported during this launch. */
  seeded: boolean;
  dataVersion: number;
}

/**
 * Prepare the local database: run schema migrations, then import the bundled seed on first
 * launch — or when an app update ships a newer bundled dataset than what is stored locally.
 * A newer dataset that was synced from Supabase is never downgraded.
 */
export async function bootstrapGameDatabase(db: SqlDatabase, bundledSeed: unknown): Promise<BootstrapResult> {
  await migrate(db);
  const info = await getDataInfo(db);
  const seedVersion = readSeedVersion(bundledSeed);

  if (info && info.dataVersion >= seedVersion) {
    return { seeded: false, dataVersion: info.dataVersion };
  }

  const dataset: GameDataset = parseDataset(bundledSeed);
  await importDataset(db, dataset, { origin: 'bundled' });
  return { seeded: true, dataVersion: dataset.meta.dataVersion };
}

function readSeedVersion(seed: unknown): number {
  const version = (seed as { meta?: { dataVersion?: unknown } } | null)?.meta?.dataVersion;
  return typeof version === 'number' ? version : 0;
}
