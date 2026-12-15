-- MOBA PRO — Migration 009
-- 1) Seasonal 90-Day Player Verification (MLBB ID + Server ID + Total Matches + Screenshot)
-- 2) Google Play Billing + Web InstaPay / Local Real-Money Payment Orders (Zero Virtual Coins)
-- 3) Hybrid Online/Offline Remote Media & Delta Asset Registry

-- ============================================================================
-- 1. SEASONAL 90-DAY PLAYER VERIFICATION
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.player_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mlbb_player_id TEXT NOT NULL CHECK (char_length(mlbb_player_id) BETWEEN 4 AND 20),
  mlbb_server_id TEXT NOT NULL CHECK (char_length(mlbb_server_id) BETWEEN 2 AND 10),
  total_matches INTEGER NOT NULL CHECK (total_matches >= 0 AND total_matches <= 200000),
  preferred_roles TEXT[] NOT NULL DEFAULT '{}',
  favorite_hero_ids TEXT[] NOT NULL DEFAULT '{}',
  screenshot_url TEXT NOT NULL,
  season_label TEXT NOT NULL DEFAULT 'Season',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'expired')),
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_player_verifications_user_status
  ON public.player_verifications (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_player_verifications_expires
  ON public.player_verifications (expires_at)
  WHERE status = 'approved';

ALTER TABLE public.player_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own verifications" ON public.player_verifications;
CREATE POLICY "Users read own verifications"
  ON public.player_verifications FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users submit own verification" ON public.player_verifications;
CREATE POLICY "Users submit own verification"
  ON public.player_verifications FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

-- RPC: Admin approves a player verification and sets a strict 90-day seasonal expiry.
CREATE OR REPLACE FUNCTION public.approve_player_verification(
  p_verification_id UUID,
  p_admin_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.player_verifications
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_row public.player_verifications;
BEGIN
  UPDATE public.player_verifications
  SET
    status = 'approved',
    reviewed_by = p_admin_id,
    reviewed_at = NOW(),
    verified_at = NOW(),
    expires_at = NOW() + INTERVAL '90 days',
    reviewer_notes = p_notes,
    updated_at = NOW()
  WHERE id = p_verification_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Verification request not found';
  END IF;

  -- Mark any older approved verification for this user as expired
  UPDATE public.player_verifications
  SET status = 'expired', updated_at = NOW()
  WHERE user_id = v_row.user_id
    AND id <> v_row.id
    AND status = 'approved';

  RETURN v_row;
END;
$$;

-- ============================================================================
-- 2. REAL-MONEY PAYMENT ORDERS (GOOGLE PLAY BILLING + WEB INSTAPAY / LOCAL)
--    No virtual Coins balance — all purchases are direct real-money orders.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL
    CHECK (channel IN ('google_play_billing', 'web_instapay', 'web_vodafone_cash', 'web_fawry')),
  product_type TEXT NOT NULL
    CHECK (product_type IN ('cosmetic', 'pro_pass', 'tournament_entry', 'partner_topup')),
  product_ref_id TEXT NOT NULL,
  amount_egp NUMERIC(10, 2) NOT NULL CHECK (amount_egp > 0),
  currency TEXT NOT NULL DEFAULT 'EGP',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'awaiting_receipt', 'verified', 'completed', 'rejected', 'refunded')),
  external_transaction_id TEXT UNIQUE,
  receipt_url TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user
  ON public.payment_orders (user_id, created_at DESC);

ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own payment orders" ON public.payment_orders;
CREATE POLICY "Users read own payment orders"
  ON public.payment_orders FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users create pending payment orders" ON public.payment_orders;
CREATE POLICY "Users create pending payment orders"
  ON public.payment_orders FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status IN ('pending', 'awaiting_receipt'));

-- ============================================================================
-- 3. HYBRID ONLINE/OFFLINE REMOTE MEDIA REGISTRY (CDN BANNERS & ASSETS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.remote_media_assets (
  asset_key TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('hero_banner', 'tournament_banner', 'academy_cover', 'promo')),
  cdn_url TEXT NOT NULL,
  blurhash TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.remote_media_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read remote media assets" ON public.remote_media_assets;
CREATE POLICY "Public read remote media assets"
  ON public.remote_media_assets FOR SELECT
  USING (true);
