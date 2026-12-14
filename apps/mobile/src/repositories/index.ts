import { getSupabaseClient } from '@/lib/supabase';

import { BundledCosmeticsRepository, SupabaseCosmeticsRepository, type CosmeticsRepository } from './cosmeticsRepository';
import { SamplePartnersRepository, SupabasePartnersRepository, type PartnersRepository } from './partnersRepository';

export * from './cosmeticsRepository';
export * from './partnersRepository';

let partners: PartnersRepository | null = null;
let cosmetics: CosmeticsRepository | null = null;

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
