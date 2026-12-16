/**
 * MOBA PRO — Supabase Edge Function: `verify-google-play-receipt`
 *
 * FAIL-CLOSED STUB:
 * Never fulfills a purchase without real Google Play Developer API verification and
 * server-side catalog price lookup (client-supplied prices are never trusted).
 * Returns HTTP 501 until Google Play OAuth2 Android Publisher verification is implemented.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !anonKey) {
    return new Response(JSON.stringify({ error: 'server_not_configured' }), { status: 503 });
  }

  // Authenticate caller
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: authErr } = await userClient.auth.getUser();
  if (authErr || !userData?.user) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
  }

  // Fail closed until real Google Play Android Publisher API verification + server price lookup
  // (`cosmetic_items.price_egp` / `tournaments.entry_fee_egp`) are implemented and tested.
  return new Response(
    JSON.stringify({
      error: 'google_play_verification_not_implemented',
      message: 'Live Google Play receipt verification is disabled until Android Publisher OAuth2 verification is deployed.',
    }),
    { status: 501, headers: { 'Content-Type': 'application/json' } },
  );
});
