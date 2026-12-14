import {
  partnerOfferSchema,
  partnerSchema,
  sponsoredPlacementSchema,
  type ClickSource,
  type Locale,
  type Partner,
  type PartnerOffer,
  type SponsoredPlacement,
} from '@abouelela/shared';
import sampleCatalogue from '@abouelela/shared/seed/sample-partners.json';
import type { SupabaseClient } from '@supabase/supabase-js';

import { withOfflineCache } from '@/lib/offlineCache';

export interface PartnersCatalog {
  partners: Partner[];
  offers: PartnerOffer[];
  placements: SponsoredPlacement[];
  /** `remote` = Supabase; `sample` = bundled fictional demo catalogue (no backend configured). */
  source: 'remote' | 'sample';
  /** Remote data served from the offline cache because the network failed. */
  stale: boolean;
}

export interface ClickInput {
  offerId: string;
  source: ClickSource;
  placementId?: string | null;
  deviceId: string;
  locale: Locale;
}

export interface PartnersRepository {
  readonly kind: 'remote' | 'sample';
  loadCatalog(): Promise<PartnersCatalog>;
  /** Records a click server-side. Returns false when de-duplicated or not recordable. */
  recordClick(input: ClickInput): Promise<boolean>;
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : null);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export function mapPartnerRow(r: Row): Partner {
  return partnerSchema.parse({
    id: r.id,
    slug: r.slug,
    kind: r.kind,
    name: r.name,
    tagline: r.tagline ?? null,
    logoUrl: str(r.logo_url),
    coverUrl: str(r.cover_url),
    websiteUrl: str(r.website_url),
    whatsappE164: str(r.whatsapp_e164),
    governorate: str(r.governorate),
    city: str(r.city),
    countryCode: r.country_code,
    isVerified: Boolean(r.is_verified),
    sortOrder: Number(r.sort_order ?? 100),
    isSample: false,
  });
}

export function mapOfferRow(r: Row): PartnerOffer {
  return partnerOfferSchema.parse({
    id: r.id,
    partnerId: r.partner_id,
    title: r.title,
    description: r.description,
    terms: r.terms ?? null,
    category: r.category,
    discountType: r.discount_type,
    discountValue: num(r.discount_value),
    priceEgp: num(r.price_egp),
    originalPriceEgp: num(r.original_price_egp),
    promoCode: str(r.promo_code),
    redeemUrl: str(r.redeem_url),
    imageUrl: str(r.image_url),
    startsAt: new Date(String(r.starts_at)).toISOString(),
    endsAt: r.ends_at ? new Date(String(r.ends_at)).toISOString() : null,
    sortOrder: Number(r.sort_order ?? 100),
    isSample: false,
  });
}

export function mapPlacementRow(r: Row): SponsoredPlacement {
  return sponsoredPlacementSchema.parse({
    id: r.id,
    slot: r.slot,
    partnerId: r.partner_id,
    offerId: str(r.offer_id),
    heroId: str(r.hero_id),
    headline: r.headline ?? null,
    priority: Number(r.priority ?? 100),
    startsAt: new Date(String(r.starts_at)).toISOString(),
    endsAt: r.ends_at ? new Date(String(r.ends_at)).toISOString() : null,
  });
}

/** Rows that fail validation are skipped (and reported in dev) instead of breaking the screen. */
function mapSafe<T>(rows: Row[] | null, map: (r: Row) => T, label: string): T[] {
  const out: T[] = [];
  for (const row of rows ?? []) {
    try {
      out.push(map(row));
    } catch (error) {
      if (__DEV__) console.warn(`[partners] skipped invalid ${label}`, row.id, error);
    }
  }
  return out;
}

export class SupabasePartnersRepository implements PartnersRepository {
  readonly kind = 'remote' as const;
  constructor(private readonly client: SupabaseClient) {}

  async loadCatalog(): Promise<PartnersCatalog> {
    const result = await withOfflineCache('partners-catalog', async () => {
      // RLS already limits these to live, non-deleted rows for players and guests.
      const [partners, offers, placements] = await Promise.all([
        this.client.from('partners').select('*').order('sort_order'),
        this.client.from('partner_offers').select('*').order('sort_order'),
        this.client.from('sponsored_placements').select('*').order('priority', { ascending: false }),
      ]);
      const error = partners.error ?? offers.error ?? placements.error;
      if (error) throw new Error(error.message);
      return {
        partners: mapSafe(partners.data, mapPartnerRow, 'partner'),
        offers: mapSafe(offers.data, mapOfferRow, 'offer'),
        placements: mapSafe(placements.data, mapPlacementRow, 'placement'),
      };
    });
    return { ...result.data, source: 'remote', stale: result.stale };
  }

  async recordClick(input: ClickInput): Promise<boolean> {
    const { data, error } = await this.client.rpc('record_offer_click', {
      p_offer_id: input.offerId,
      p_source: input.source,
      p_placement_id: input.placementId ?? null,
      p_device_id: input.deviceId,
      p_locale: input.locale,
    });
    if (error) throw new Error(error.message);
    return data !== null;
  }
}

/** Fictional demo catalogue for builds without a backend. Clicks are only logged locally. */
export class SamplePartnersRepository implements PartnersRepository {
  readonly kind = 'sample' as const;

  async loadCatalog(): Promise<PartnersCatalog> {
    return {
      partners: sampleCatalogue.partners.map((p) => partnerSchema.parse(p)),
      offers: sampleCatalogue.offers.map((o) => partnerOfferSchema.parse(o)),
      placements: sampleCatalogue.placements.map((p) => sponsoredPlacementSchema.parse(p)),
      source: 'sample',
      stale: false,
    };
  }

  async recordClick(): Promise<boolean> {
    return false;
  }
}
