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

import { withOfflineCache } from '@/lib/offlineCache';

export interface CosmeticsRepository {
  readonly kind: 'remote' | 'bundled';
  listCatalogue(): Promise<CosmeticItem[]>;
  /** `null` for guests (no account → no wallet). */
  getWallet(userId: string | null): Promise<Wallet | null>;
  listOwned(userId: string | null): Promise<OwnedCosmetic[]>;
  /** Server-verified coin purchase. Throws with a readable code on failure. */
  purchaseWithCoins(item: CosmeticItem): Promise<void>;
  equip(item: CosmeticItem): Promise<void>;
  unequip(item: CosmeticItem): Promise<void>;
}

export class CosmeticsError extends Error {
  constructor(
    readonly code: 'sign_in_required' | 'insufficient_coins' | 'owned' | 'not_owned' | 'unavailable' | 'network',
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
    priceCoins: r.price_coins === null ? null : Number(r.price_coins),
    priceEgp: r.price_egp === null ? null : Number(r.price_egp),
    previewConfig: r.preview_config_json ?? {},
    sortOrder: Number(r.sort_order ?? 100),
  });
}

/** Maps Postgres error text from the security-definer functions onto stable codes. */
export function toCosmeticsError(message: string): CosmeticsError {
  if (/insufficient coins/i.test(message)) return new CosmeticsError('insufficient_coins', message);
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

  async getWallet(userId: string | null): Promise<Wallet | null> {
    if (!userId) return null;
    const { data, error } = await this.client.from('wallets').select('coins_balance, xp_balance').eq('user_id', userId).maybeSingle();
    if (error) throw new CosmeticsError('network', error.message);
    return walletSchema.parse({ coinsBalance: data?.coins_balance ?? 0, xpBalance: data?.xp_balance ?? 0 });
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

  async purchaseWithCoins(item: CosmeticItem): Promise<void> {
    const { error } = await this.client.rpc('purchase_cosmetic_with_coins', { p_cosmetic_id: item.id });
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

  async getWallet(): Promise<Wallet | null> {
    return null;
  }

  async listOwned(): Promise<OwnedCosmetic[]> {
    return [];
  }

  async purchaseWithCoins(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }

  async equip(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }

  async unequip(): Promise<void> {
    throw new CosmeticsError('sign_in_required');
  }
}
