import { normalizeSearchText, type OfferCategory, type Partner, type PartnerOffer, type SponsoredPlacement } from '@abouelela/shared';

/** Offers in the window [startsAt, endsAt) are live. */
export function isOfferLive(offer: Pick<PartnerOffer, 'startsAt' | 'endsAt'>, now: Date = new Date()): boolean {
  const t = now.getTime();
  if (Date.parse(offer.startsAt) > t) return false;
  return offer.endsAt === null || Date.parse(offer.endsAt) > t;
}

/** Whole days left before an offer ends (`null` = open-ended). Never negative. */
export function daysLeft(offer: Pick<PartnerOffer, 'endsAt'>, now: Date = new Date()): number | null {
  if (offer.endsAt === null) return null;
  const ms = Date.parse(offer.endsAt) - now.getTime();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

/** Offers ending within 3 days get an urgency badge. */
export const isEndingSoon = (offer: Pick<PartnerOffer, 'endsAt'>, now: Date = new Date()) => {
  const left = daysLeft(offer, now);
  return left !== null && left <= 3;
};

/** EGP saved compared with the original price, when both prices are known. */
export function savingsEgp(offer: Pick<PartnerOffer, 'priceEgp' | 'originalPriceEgp'>): number | null {
  if (offer.priceEgp === null || offer.originalPriceEgp === null) return null;
  const saved = offer.originalPriceEgp - offer.priceEgp;
  return saved > 0 ? Math.round(saved) : null;
}

/** Discount label descriptor — the screen turns it into localized text. */
export type DiscountBadge =
  | { kind: 'percent'; value: number }
  | { kind: 'fixed'; value: number }
  | { kind: 'bundle'; percentOff: number | null }
  | { kind: 'gift' };

export function discountBadge(offer: Pick<PartnerOffer, 'discountType' | 'discountValue' | 'priceEgp' | 'originalPriceEgp'>): DiscountBadge {
  switch (offer.discountType) {
    case 'percent':
      return { kind: 'percent', value: Math.round(offer.discountValue ?? 0) };
    case 'fixed_egp':
      return { kind: 'fixed', value: Math.round(offer.discountValue ?? savingsEgp(offer) ?? 0) };
    case 'bundle': {
      const saved = savingsEgp(offer);
      const pct = saved !== null && offer.originalPriceEgp ? Math.round((saved / offer.originalPriceEgp) * 100) : null;
      return { kind: 'bundle', percentOff: pct };
    }
    case 'gift':
      return { kind: 'gift' };
  }
}

export interface OfferFilters {
  category?: OfferCategory | null;
  query?: string;
  governorate?: string | null;
  verifiedOnly?: boolean;
}

export interface OfferWithPartner {
  offer: PartnerOffer;
  partner: Partner;
}

/** Joins offers to their partners, drops orphans / expired offers, filters and sorts. */
export function buildOfferFeed(
  offers: readonly PartnerOffer[],
  partners: readonly Partner[],
  filters: OfferFilters = {},
  now: Date = new Date(),
): OfferWithPartner[] {
  const byId = new Map(partners.map((p) => [p.id, p]));
  const q = filters.query ? normalizeSearchText(filters.query) : '';
  return offers
    .map((offer) => ({ offer, partner: byId.get(offer.partnerId) }))
    .filter((x): x is OfferWithPartner => Boolean(x.partner))
    .filter(({ offer }) => isOfferLive(offer, now))
    .filter(({ offer }) => !filters.category || offer.category === filters.category)
    .filter(({ partner }) => !filters.governorate || partner.governorate === filters.governorate)
    .filter(({ partner }) => !filters.verifiedOnly || partner.isVerified)
    .filter(({ offer, partner }) => {
      if (!q) return true;
      const haystack = normalizeSearchText(
        [offer.title.en, offer.title.ar, offer.description.en, offer.description.ar, partner.name.en, partner.name.ar].join(' '),
      );
      return haystack.includes(q);
    })
    .sort(
      (a, b) =>
        Number(isEndingSoon(b.offer, now)) - Number(isEndingSoon(a.offer, now)) ||
        Number(b.partner.isVerified) - Number(a.partner.isVerified) ||
        a.offer.sortOrder - b.offer.sortOrder ||
        a.offer.id.localeCompare(b.offer.id),
    );
}

/** Live placements for a slot, highest priority first, optionally targeted to a hero. */
export function placementsForSlot(
  placements: readonly SponsoredPlacement[],
  slot: SponsoredPlacement['slot'],
  options: { heroId?: string; now?: Date } = {},
): SponsoredPlacement[] {
  const now = options.now ?? new Date();
  return placements
    .filter((p) => p.slot === slot && isOfferLive(p, now))
    .filter((p) => p.heroId === null || p.heroId === options.heroId)
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
}

/** Distinct governorates that have at least one partner, for the location filter. */
export function partnerGovernorates(partners: readonly Partner[]): string[] {
  return [...new Set(partners.map((p) => p.governorate).filter((g): g is string => Boolean(g)))].sort();
}
