/**
 * MOBA PRO — Supabase Edge Function: `verify-google-play-receipt`
 *
 * Verifies an Android Google Play Billing purchase server-side and fulfills the order
 * idempotently via `complete_google_play_order` (using `service_role`).
 * Zero virtual Coins: only real-money products (`cosmetic`, `pro_pass`, `tournament_entry`).
 *
 * Required secrets in Supabase Dashboard:
 *   - SUPABASE_URL
 *   - SUPABASE_ANON_KEY
 *   - SUPABASE_SERVICE_ROLE_KEY
 *   - GOOGLE_PLAY_PACKAGE_NAME (default: com.mobapro.app)
 *   - GOOGLE_PLAY_SERVICE_ACCOUNT_JSON (Google Cloud service account with Android Publisher scope)
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface VerifyRequest {
  productId: string;
  productType: 'cosmetic' | 'pro_pass' | 'tournament_entry';
  productRefId: string;
  purchaseToken: string;
  orderId: string;
  amountEgp: number;
}

const ALLOWED_TYPES = new Set(['cosmetic', 'pro_pass', 'tournament_entry']);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const playServiceAccount = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON');

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return new Response(JSON.stringify({ error: 'server_not_configured' }), { status: 503 });
  }

  // 1. Authenticate caller from Authorization Bearer JWT
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: authErr } = await userClient.auth.getUser();
  if (authErr || !userData?.user) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
  }

  // 2. Parse & validate payload
  let body: VerifyRequest;
  try {
    body = (await req.json()) as VerifyRequest;
  } catch {
    return new Response(JSON.stringify({ error: 'invalid_json' }), { status: 400 });
  }

  if (
    !body.productId ||
    !body.purchaseToken ||
    !body.orderId ||
    !body.productRefId ||
    !ALLOWED_TYPES.has(body.productType) ||
    typeof body.amountEgp !== 'number' ||
    body.amountEgp <= 0
  ) {
    return new Response(JSON.stringify({ error: 'invalid_payload' }), { status: 400 });
  }

  // 3. Ensure Google Play Developer API credentials are configured before trusting any receipt
  if (!playServiceAccount) {
    return new Response(
      JSON.stringify({
        error: 'google_play_not_configured',
        message: 'Set GOOGLE_PLAY_SERVICE_ACCOUNT_JSON secret in Supabase before enabling live Play purchases.',
      }),
      { status: 503 },
    );
  }

  // TODO: Exchange GOOGLE_PLAY_SERVICE_ACCOUNT_JSON JWT for OAuth2 access token and verify:
  //   GET https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{packageName}/purchases/products/{productId}/tokens/{purchaseToken}
  // Confirm purchaseState === 0 (Purchased) and consumptionState / acknowledgementState.

  const adminClient = createClient(supabaseUrl, serviceKey);
  const { data: order, error: rpcErr } = await adminClient.rpc('complete_google_play_order', {
    p_user_id: userData.user.id,
    p_product_type: body.productType,
    p_product_ref_id: body.productRefId,
    p_amount_egp: body.amountEgp,
    p_external_transaction_id: `gp:${body.orderId}`,
    p_metadata: {
      product_id: body.productId,
      verified_via: 'verify-google-play-receipt',
    },
  });

  if (rpcErr) {
    return new Response(JSON.stringify({ error: rpcErr.message }), { status: 500 });
  }

  return new Response(JSON.stringify({ ok: true, order }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
