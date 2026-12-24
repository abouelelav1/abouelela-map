/**
 * MOBA PRO — Supabase Edge Function: `admob-ssv` (rewarded ads, migration 043)
 *
 * AdMob calls this address after a player finishes a rewarded ad. Nothing else can count a view:
 *   1. Google's signature over the query string is checked;
 *   2. the ad unit must be ours (secret ADMOB_REWARDED_UNITS, comma separated; empty = refuse all);
 *   3. `record_ad_view` counts the transaction once, applies the daily limit and unlocks the item.
 *
 * Deploy with JWT verification off (Google sends no Supabase token): `--no-verify-jwt`.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { verifyCallback, type VerifierKey } from './verify.ts';

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const KEYS_TTL_MS = 12 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let cache: { keys: VerifierKey[]; at: number } | null = null;
async function verifierKeys(): Promise<VerifierKey[]> {
  if (cache && Date.now() - cache.at < KEYS_TTL_MS) return cache.keys;
  const res = await fetch(KEYS_URL);
  if (!res.ok) throw new Error(`keys ${res.status}`);
  cache = { keys: ((await res.json()) as { keys: VerifierKey[] }).keys, at: Date.now() };
  return cache.keys;
}

const reply = (status: number, result: string) => new Response(JSON.stringify({ result }), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'GET') return reply(405, 'method_not_allowed');
  const units = (Deno.env.get('ADMOB_REWARDED_UNITS') ?? '').split(',').map((u) => u.trim()).filter(Boolean);
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!units.length || !url || !serviceKey) return reply(503, 'not_configured');

  let keys: VerifierKey[];
  try {
    keys = await verifierKeys();
  } catch {
    return reply(503, 'keys_unavailable'); // AdMob tries again
  }
  const verdict = await verifyCallback(new URL(req.url).search.slice(1), keys, Date.now());
  if (!verdict.ok) return reply(403, verdict.reason);

  const { adUnit, transactionId, userId, cosmeticId } = verdict.callback;
  // The "verify URL" button in AdMob sends a signed test without a player.
  if (!userId && !cosmeticId) return reply(200, 'test_ok');
  if (!units.includes(adUnit) && !units.some((u) => u.endsWith(`/${adUnit}`))) return reply(403, 'unknown_ad_unit');
  if (!UUID.test(userId) || !UUID.test(cosmeticId) || transactionId.length < 6) return reply(400, 'malformed');

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await db.rpc('record_ad_view', { p_user_id: userId, p_cosmetic_id: cosmeticId, p_transaction_id: transactionId });
  if (error) return reply(500, 'not_saved'); // AdMob tries again
  return reply(200, String(data));
});
