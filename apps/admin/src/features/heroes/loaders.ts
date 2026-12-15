import 'server-only';

import { cache } from 'react';

import { fail, type Result } from '@/lib/db/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import type { HeroRow } from './domain/heroForm';
import { getHero, getHeroFormOptions, type HeroFormOptions } from './repository';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** One read per request, shared by the hero layout and its tab pages. */
export const loadHero = cache(async (id: string): Promise<Result<HeroRow>> => {
  if (!SLUG.test(id)) return fail('not_found');
  const db = await createSupabaseServerClient();
  if (!db) return fail('network');
  return getHero(db, id);
});

export const loadHeroFormOptions = cache(async (): Promise<Result<HeroFormOptions>> => {
  const db = await createSupabaseServerClient();
  if (!db) return fail('network');
  return getHeroFormOptions(db);
});
