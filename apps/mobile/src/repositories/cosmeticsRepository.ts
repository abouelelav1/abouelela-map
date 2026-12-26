import {
  cosmeticItemSchema,
  ownedCosmeticSchema,
  walletSchema,
  type CosmeticItem,
  type OwnedCosmetic,
  type Wallet,
} from '@abouelela/shared';
import bundled from '@abouelela/shared/seed/cosmetics.json';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { UnlockProgress } from '@/domain/cosmetics/catalog';
import { CosmeticsError, toCosmeticsError } from '@/domain/cosmetics/errors';

import { withOfflineCache } from '@/lib/offlineCache';

export { CosmeticsError, toCosmeticsError } from '@/domain/cosmetics/errors';

export interface CosmeticsRepository {
  readonly kind: 'remote' | 'bundled';
  listCatalogue(): Promise<CosmeticItem[]>;
  /** Earn-only Coins + XP; `null` for guests. */
  getWallet(userId: string | null): Promise<Wallet | null>;
  /**
   * Server-side Coin purchase (price, balance and ownership are checked in the database).
   * The idempotency key makes a retried request safe: it never charges twice.
   */
  purchaseWithCoins(item: CosmeticItem, idempotencyKey: string): Promise<void>;
  listOwned(userId: string | null): Promise<OwnedCosmetic[]>;
  /** Verified rewarded-ad views per cosmetic id. */
  listAdViews(userId: string | null): Promise<Record<string, number>>;
  /**
   * Sends a successful Google Play purchase to the backend, which verifies the token with
   * Google and grants the item. Nothing is granted on the device.
   */
  verifyPlayPurchase(userId: string, item: CosmeticItem, purchase: PlayPurchaseRef): Promise<void>;
  /** Takes a free item the player has reached; the server checks his progress. */
  claim(item: CosmeticItem): Promise<void>;
  /** The player's own numbers for the unlock requirements; `null` for guests. */
  getUnlockProgress(userId: string | null): Promise<UnlockProgress | null>;
  /** Ids of what another player wears. */
  getPlayerLoadout(playerNumber: number): Promise<string[]>;
  /** Player number → the border he wears. Players without one, or with a hidden profile, are left out. */
  getWornBorders(playerNumbers: readonly number[]): Promise<Map<number, string>>;
  equip(item: CosmeticItem): Promise<void>;
  unequip(item: CosmeticItem): Promise<void>;
}

export interface PlayPurchaseRef {
  productId: string;
  purchaseToken: string;
}

/** Bundled catalogue (slug doubles as id offline). */
export function bundledCatalogue(): CosmeticItem[] {
  return bundled.items.map((i) => cosmeticItemSchema.parse({ ...i, id: i.slug }));
}

type Row = Record<string, unknown>;

export function mapCosmeticRow(r: Row): CosmeticItem {
  return cosmeticItemSchema.parse({
    id: r.id,
    slug: r.slug,
    type: r.type,
    nameAr: r.name_ar,
    nameEn: r.name_en,
    rarity: r.rarity,
    priceCoins: r.price_coins === null ? null : Number(r.price_coins),
    priceEgp: r.price_egp === null ? null : Number(r.price_egp),
    priceAds: r.price_ads === null || r.price_ads === undefined ? null : Number(r.price_ads),
    unlock: r.unlock ?? null,
    previewConfig: r.preview_config_json ?? {},
    sortOrder: Number(r.sort_order ?? 100),
  });
}

export class SupabaseCosmeticsRepository implements CosmeticsRepository {
  readonly kind = 'remote' as const;
  constructor(private readonly client: SupabaseClient) {}

  async listCatalogue(): Promise<CosmeticItem[]> {
    try {
      const result = await withOfflineCache('cosmetics-catalogue', async () => {
        const { data, error } = await this.client.from('cosmetic_items').select('*').order('sort_order');
        if (error) throw new Error(error.message);
        // A row this version cannot draw (a newer type) is skipped, not allowed to empty the shop.
        return (data ?? []).flatMap((r) => {
          try {
            return [mapCosmeticRow(r)];
          } catch {
            return [];
          }
        });
      });
      return result.data.length ? result.data : bundledCatalogue();
    } catch {
      // Never show an empty shop: fall back to the catalogue shipped with the app.
      return bundledCatalogue();
    }
  }

  async getWallet(userId: string | null): Promise<Wallet | null> {
    if (!userId) return null;
    const { data, error } = await this.client.from('wallets').select('coins_balance, xp_balance').eq('user_id', userId).maybeSingle();
    if (error) throw new CosmeticsError('network', error.message);
    return walletSchema.parse({ coinsBalance: data?.coins_balance ?? 0, xpBalance: data?.xp_balance ?? 0 });
  }

  async purchaseWithCoins(item: CosmeticItem, idempotencyKey: string): Promise<void> {
    const { error } = await this.client.rpc('purchase_cosmetic_with_coins', {
      p_cosmetic_id: item.id,
      p_idempotency_key: idempotencyKey,
      // Refused if an admin changed the price after the player opened the shop.
      p_expected_price: item.priceCoins,
    });
    if (error) throw toCosmeticsError(error.message);
  }

  async listOwned(userId: string | null): Promise<OwnedCosmetic[]> {
    if (!userId) return [];
    const { data, error } = await this.client
      .from('user_cosmetics')
      .select('cosmetic_id, cosmetic_type, is_equipped, acquired_at')
      .eq('user_id', userId);
    if (error) throw new CosmeticsError('network', error.message);
    return (data ?? []).flatMap((r) => {
      const row = ownedCosmeticSchema.safeParse({
        cosmeticId: r.cosmetic_id,
        type: r.cosmetic_type,
        isEquipped: r.is_equipped,
        acquiredAt: new Date(r.acquired_at as string).toISOString(),
      });
      return row.success ? [row.data] : [];
    });
  }

  async listAdViews(userId: string | null): Promise<Record<string, number>> {
    if (!userId) return {};
    const { data, error } = await this.client.from('ad_views').select('cosmetic_id').eq('user_id', userId);
    if (error) throw new CosmeticsError('network', error.message);
    const out: Record<string, number> = {};
    for (const r of data ?? []) out[String(r.cosmetic_id)] = (out[String(r.cosmetic_id)] ?? 0) + 1;
    return out;
  }

  async verifyPlayPurchase(_userId: string, item: CosmeticItem, purchase: PlayPurchaseRef): Promise<void> {
    if (item.priceEgp === null) throw new CosmeticsError('unavailable');
    // The Edge Function checks the token with Google Play and fulfils the order with the
    // service role (complete_google_play_order). The device never writes orders itself.
    const { error } = await this.client.functions.invoke('verify-google-play-receipt', {
      body: {
        productType: 'cosmetic',
        productRefId: item.slug,
        productId: purchase.productId,
        purchaseToken: purchase.purchaseToken,
      },
    });
    if (error) throw toCosmeticsError(error.message);
  }

  async claim(item: CosmeticItem): Promise<void> {
    const { error } = await this.client.rpc('claim_cosmetic', { p_cosmetic_id: item.id });
    if (error) throw toCosmeticsError(error.message);
  }

  async getUnlockProgress(userId: string | null): Promise<UnlockProgress | null> {
    if (!userId) return null;
    const { data, error } = await this.client.rpc('get_unlock_progress');
    if (error) throw toCosmeticsError(error.message);
    const r = (data ?? {}) as Record<string, unknown>;
    return { level: Number(r.level) || 0, missions: Number(r.missions) || 0, streak: Number(r.streak) || 0, achievements: Number(r.achievements) || 0 };
  }

  async getPlayerLoadout(playerNumber: number): Promise<string[]> {
    const { data, error } = await this.client.rpc('get_player_loadout', { p_player_number: playerNumber });
    if (error) throw toCosmeticsError(error.message);
    return (Array.isArray(data) ? (data as Row[]) : []).map((r) => String(r.cosmetic_id));
  }

  async getWornBorders(playerNumbers: readonly number[]): Promise<Map<number, string>> {
    const { data, error } = await this.client.rpc('get_worn_borders', { p_player_numbers: playerNumbers });
    if (error) throw toCosmeticsError(error.message);
    return new Map((Array.isArray(data) ? (data as Row[]) : []).map((r) => [Number(r.player_number), String(r.cosmetic_id)]));
  }

  async equip(item: CosmeticItem): Promise<void> {
    const { error } = await this.client.rpc('equip_cosmetic', { p_cosmetic_id: item.id });
    if (error) throw toCosmeticsError(error.message);
  }

  async unequip(item: CosmeticItem): Promise<void> {
    const { error } = await this.client.rpc('unequip_cosmetic', { p_cosmetic_id: item.id });
    if (error) throw toCosmeticsError(error.message);
  }
}

/** No backend: the shop is browse-and-preview only; ownership needs an account. */
export class BundledCosmeticsRepository implements CosmeticsRepository {
  readonly kind = 'bundled' as const;

  async listCatalogue(): Promise<CosmeticItem[]> {
    return bundledCatalogue();
  }

  async getWallet(): Promise<Wallet | null> {
    return null;
  }

  async purchaseWithCoins(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }

  async listAdViews(): Promise<Record<string, number>> {
    return {};
  }

  async listOwned(): Promise<OwnedCosmetic[]> {
    return [];
  }

  async claim(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }

  async getUnlockProgress(): Promise<UnlockProgress | null> {
    return null;
  }

  async getWornBorders(): Promise<Map<number, string>> {
    return new Map();
  }
  async getPlayerLoadout(): Promise<string[]> {
    return [];
  }

  async verifyPlayPurchase(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }

  async equip(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }

  async unequip(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }
}
