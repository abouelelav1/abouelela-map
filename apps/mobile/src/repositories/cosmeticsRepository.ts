import {
  cosmeticItemSchema,
  ownedCosmeticSchema,
  playerProgressSchema,
  type CosmeticItem,
  type OwnedCosmetic,
  type PlayerProgress,
} from '@abouelela/shared';
import bundled from '@abouelela/shared/seed/cosmetics.json';
import type { SupabaseClient } from '@supabase/supabase-js';

import { withOfflineCache } from '@/lib/offlineCache';

export interface CosmeticsRepository {
  readonly kind: 'remote' | 'bundled';
  listCatalogue(): Promise<CosmeticItem[]>;
  /** XP progress; `null` for guests. */
  getProgress(userId: string | null): Promise<PlayerProgress | null>;
  listOwned(userId: string | null): Promise<OwnedCosmetic[]>;
  /**
   * Sends a successful Google Play purchase to the backend, which verifies the token with
   * Google and grants the item. Nothing is granted on the device.
   */
  verifyPlayPurchase(userId: string, item: CosmeticItem, purchase: PlayPurchaseRef): Promise<void>;
  equip(item: CosmeticItem): Promise<void>;
  unequip(item: CosmeticItem): Promise<void>;
}

export interface PlayPurchaseRef {
  productId: string;
  purchaseToken: string;
}

export class CosmeticsError extends Error {
  constructor(
    readonly code: 'sign_in_required' | 'owned' | 'not_owned' | 'unavailable' | 'network',
    message?: string,
  ) {
    super(message ?? code);
  }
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
    priceEgp: r.price_egp === null ? null : Number(r.price_egp),
    previewConfig: r.preview_config_json ?? {},
    sortOrder: Number(r.sort_order ?? 100),
  });
}

/** Maps Postgres error text from the security-definer functions onto stable codes. */
export function toCosmeticsError(message: string): CosmeticsError {
  if (/already owned/i.test(message)) return new CosmeticsError('owned', message);
  if (/not owned/i.test(message)) return new CosmeticsError('not_owned', message);
  if (/sign in required/i.test(message)) return new CosmeticsError('sign_in_required', message);
  if (/not available|cannot be bought/i.test(message)) return new CosmeticsError('unavailable', message);
  return new CosmeticsError('network', message);
}

export class SupabaseCosmeticsRepository implements CosmeticsRepository {
  readonly kind = 'remote' as const;
  constructor(private readonly client: SupabaseClient) {}

  async listCatalogue(): Promise<CosmeticItem[]> {
    try {
      const result = await withOfflineCache('cosmetics-catalogue', async () => {
        const { data, error } = await this.client.from('cosmetic_items').select('*').order('sort_order');
        if (error) throw new Error(error.message);
        return (data ?? []).map(mapCosmeticRow);
      });
      return result.data.length ? result.data : bundledCatalogue();
    } catch {
      // Never show an empty shop: fall back to the catalogue shipped with the app.
      return bundledCatalogue();
    }
  }

  async getProgress(userId: string | null): Promise<PlayerProgress | null> {
    if (!userId) return null;
    const { data, error } = await this.client.from('wallets').select('xp_balance').eq('user_id', userId).maybeSingle();
    if (error) throw new CosmeticsError('network', error.message);
    return playerProgressSchema.parse({ xpBalance: data?.xp_balance ?? 0 });
  }

  async listOwned(userId: string | null): Promise<OwnedCosmetic[]> {
    if (!userId) return [];
    const { data, error } = await this.client
      .from('user_cosmetics')
      .select('cosmetic_id, cosmetic_type, is_equipped, acquired_at')
      .eq('user_id', userId);
    if (error) throw new CosmeticsError('network', error.message);
    return (data ?? []).map((r) =>
      ownedCosmeticSchema.parse({
        cosmeticId: r.cosmetic_id,
        type: r.cosmetic_type,
        isEquipped: r.is_equipped,
        acquiredAt: new Date(r.acquired_at as string).toISOString(),
      }),
    );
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

  async getProgress(): Promise<PlayerProgress | null> {
    return null;
  }

  async listOwned(): Promise<OwnedCosmetic[]> {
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
