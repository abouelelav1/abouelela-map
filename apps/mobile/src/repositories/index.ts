import { getSupabaseClient } from '@/lib/supabase';

import { BundledCosmeticsRepository, SupabaseCosmeticsRepository, type CosmeticsRepository } from './cosmeticsRepository';
import { SamplePartnersRepository, SupabasePartnersRepository, type PartnersRepository } from './partnersRepository';
import { LocalFirstUserBuildsRepository, type UserBuildsRepository } from './userBuildsRepository';

export * from './cosmeticsRepository';
export * from './partnersRepository';
export * from './userBuildsRepository';

let partners: PartnersRepository | null = null;
let cosmetics: CosmeticsRepository | null = null;
let userBuilds: UserBuildsRepository | null = null;

/** Supabase when configured, otherwise the bundled fallbacks. */
export function getPartnersRepository(): PartnersRepository {
  if (!partners) {
    const client = getSupabaseClient();
    partners = client ? new SupabasePartnersRepository(client) : new SamplePartnersRepository();
  }
  return partners;
}

export function getCosmeticsRepository(): CosmeticsRepository {
  if (!cosmetics) {
    const client = getSupabaseClient();
    cosmetics = client ? new SupabaseCosmeticsRepository(client) : new BundledCosmeticsRepository();
  }
  return cosmetics;
}

/** The player's own builds: on the device first, mirrored to Supabase when signed in. */
export function getUserBuildsRepository(): UserBuildsRepository {
  userBuilds ??= new LocalFirstUserBuildsRepository(getSupabaseClient());
  return userBuilds;
}
