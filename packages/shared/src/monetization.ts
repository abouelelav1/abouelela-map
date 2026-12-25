import { z } from 'zod';

import { localizedTextSchema } from './schemas';

/**
 * Partner stores, offers, sponsored placements and cosmetics (profile flex).
 * camelCase app models; the Supabase repositories map the snake_case rows of
 * `supabase/migrations/002_partners_monetization.sql` onto these shapes.
 */

export const PARTNER_KINDS = ['store', 'gaming_cafe', 'brand', 'tournament_organizer', 'telecom'] as const;
export const OFFER_CATEGORIES = [
  'diamonds',
  'gaming_gear',
  'mobile_accessories',
  'internet_bundle',
  'cafe_time',
  'tournament_entry',
  'other',
] as const;
export const DISCOUNT_TYPES = ['percent', 'fixed_egp', 'bundle', 'gift'] as const;
export const PLACEMENT_SLOTS = ['home_banner', 'home_carousel', 'hero_detail', 'items_guide', 'stores_featured'] as const;
export const CLICK_SOURCES = [
  'stores_list',
  'offer_detail',
  'home_banner',
  'home_carousel',
  'hero_detail',
  'items_guide',
  'stores_featured',
  'deep_link',
] as const;
/** Worn by the shadow warrior on the profile stage. The frame slot is `avatar_border`. */
export const GEAR_TYPES = ['helmet', 'armor', 'weapon', 'wings', 'aura'] as const;
export const COSMETIC_TYPES = ['avatar_border', 'profile_theme', 'banner', 'title', 'badge', ...GEAR_TYPES, 'name_style', 'skin', 'nameplate'] as const;
/** The six slots around the warrior. */
export const EQUIPMENT_SLOTS = [...GEAR_TYPES, 'avatar_border'] as const;
export const COSMETIC_RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic', 'sssr'] as const;

export type PartnerKind = (typeof PARTNER_KINDS)[number];
export type OfferCategory = (typeof OFFER_CATEGORIES)[number];
export type DiscountType = (typeof DISCOUNT_TYPES)[number];
export type PlacementSlot = (typeof PLACEMENT_SLOTS)[number];
export type ClickSource = (typeof CLICK_SOURCES)[number];
export type GearType = (typeof GEAR_TYPES)[number];
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];
export type CosmeticType = (typeof COSMETIC_TYPES)[number];
export type CosmeticRarity = (typeof COSMETIC_RARITIES)[number];

const httpsUrl = z.url().refine((u) => u.startsWith('https://'), 'must be https');
const isoDate = z.iso.datetime({ offset: true });

export const partnerSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  kind: z.enum(PARTNER_KINDS),
  name: localizedTextSchema,
  tagline: localizedTextSchema.nullable(),
  logoUrl: httpsUrl.nullable(),
  coverUrl: httpsUrl.nullable(),
  websiteUrl: httpsUrl.nullable(),
  whatsappE164: z.string().regex(/^\+[1-9][0-9]{7,14}$/).nullable(),
  governorate: z.string().nullable(),
  city: z.string().nullable(),
  countryCode: z.string().length(2),
  isVerified: z.boolean(),
  sortOrder: z.number().int(),
  /** True for the bundled demo catalogue shown when no backend is configured. */
  isSample: z.boolean().default(false),
});

export const partnerOfferSchema = z
  .object({
    id: z.string().min(1),
    partnerId: z.string().min(1),
    title: localizedTextSchema,
    description: localizedTextSchema,
    terms: localizedTextSchema.nullable(),
    category: z.enum(OFFER_CATEGORIES),
    discountType: z.enum(DISCOUNT_TYPES),
    discountValue: z.number().positive().nullable(),
    priceEgp: z.number().nonnegative().nullable(),
    originalPriceEgp: z.number().nonnegative().nullable(),
    promoCode: z.string().regex(/^[A-Z0-9_-]{3,24}$/).nullable(),
    redeemUrl: httpsUrl.nullable(),
    imageUrl: httpsUrl.nullable(),
    startsAt: isoDate,
    endsAt: isoDate.nullable(),
    sortOrder: z.number().int(),
    isSample: z.boolean().default(false),
  })
  .refine((o) => o.discountType !== 'percent' || (o.discountValue !== null && o.discountValue <= 100), {
    message: 'percent discounts need a value ≤ 100',
  });

export const sponsoredPlacementSchema = z.object({
  id: z.string().min(1),
  slot: z.enum(PLACEMENT_SLOTS),
  partnerId: z.string().min(1),
  offerId: z.string().nullable(),
  heroId: z.string().nullable(),
  headline: localizedTextSchema.nullable(),
  priority: z.number().int().min(0).max(1000),
  startsAt: isoDate,
  endsAt: isoDate.nullable(),
});

const layerBoxSchema = z.object({ x: z.number(), y: z.number(), width: z.number().positive() });
/** How a layer moves on the stage. Unknown to an older app = it stands still. */
export const animationConfigSchema = z.object({
  kind: z.enum(['shimmer', 'sway', 'flap', 'pulse', 'float']),
  durationMs: z.number().int().min(300).max(20000).optional(),
  /** Degrees for sway, points for float, share of the size for flap and pulse. */
  amplitude: z.number().min(0).max(30).optional(),
});

/** What a player must reach to take an item for free. */
export const UNLOCK_KINDS = ['level', 'missions', 'streak', 'achievements'] as const;
export const cosmeticUnlockSchema = z.object({ kind: z.enum(UNLOCK_KINDS), value: z.number().int().positive() });
export type UnlockKind = (typeof UNLOCK_KINDS)[number];
export type CosmeticUnlock = z.infer<typeof cosmeticUnlockSchema>;

/** Rendering recipe for a cosmetic; every field is optional so older clients ignore new ones. */
export const cosmeticPreviewConfigSchema = z.object({
  /** Gradient stops for frames, themes and banners (2–4 colours). */
  stops: z.array(z.string().regex(/^#[0-9A-Fa-f]{6}$/)).min(2).max(4).optional(),
  glow: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  /** Frame ornament style drawn by the client. */
  ornament: z.enum(['crown', 'circuit', 'flame', 'void', 'laurel', 'none']).optional(),
  animated: z.boolean().optional(),
  /** For the team only: players do not see it in the shop, and the database refuses it to them. */
  staffOnly: z.boolean().optional(),
  /** A personal gift (such as a frame with a name on it): only who has it sees it in the shop. */
  giftOnly: z.boolean().optional(),
  /** Title text colour / badge icon name. */
  textColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  icon: z.string().optional(),
  /** Picture bundled with the app: `<slot>-<rarity>` on the gear sheet, or a name in assets/cosmetics/index.json. */
  art: z.string().optional(),
  shape: z.enum(['round', 'square']).optional(),
  /** Whose skin it is, for the shop's filter. */
  gender: z.enum(['male', 'female']).optional(),
  /** Moving particles of a cover. */
  particles: z.enum(['stars', 'snow', 'embers', 'sparks']).optional(),
  /** A picture (animated WebP too) drawn over the warrior instead of `art`; https only. */
  layerAssetUrl: z.string().url().startsWith('https://').optional(),
  /** A skin's moving loop (animated WebP, or a video from app 1.2.0 on); https only. Without it the still skin shows. */
  liveVideoUrl: z.string().url().startsWith('https://').optional(),
  /** Where that picture goes on the 340 × 404 figure; the slot's usual place when missing. */
  layerBox: layerBoxSchema.optional(),
  animationConfig: animationConfigSchema.optional(),
});

export const cosmeticItemSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  type: z.enum(COSMETIC_TYPES),
  nameAr: z.string().min(2),
  nameEn: z.string().min(2),
  rarity: z.enum(COSMETIC_RARITIES),
  /** Earn-only Coins price; null = not sold for Coins. */
  priceCoins: z.number().int().positive().nullable(),
  /** Google Play price in EGP; null = not sold on Google Play. An item has at most one price (none = reward only). */
  priceEgp: z.number().positive().nullable(),
  /** Rewarded ads that unlock the item, next to its price; null = not offered. */
  priceAds: z.number().int().min(1).max(50).nullable().default(null),
  /** Reached by playing instead of paid for; null = not offered. */
  unlock: cosmeticUnlockSchema.nullable().default(null),
  previewConfig: cosmeticPreviewConfigSchema,
  sortOrder: z.number().int(),
});

/** Player wallet: earn-only Coins (never bought or cashed out) and XP progress. */
export const walletSchema = z.object({
  coinsBalance: z.number().int().nonnegative(),
  xpBalance: z.number().int().nonnegative(),
});

export const ownedCosmeticSchema = z.object({
  cosmeticId: z.string().min(1),
  type: z.enum(COSMETIC_TYPES),
  isEquipped: z.boolean(),
  acquiredAt: isoDate,
});

export type Partner = z.infer<typeof partnerSchema>;
export type PartnerOffer = z.infer<typeof partnerOfferSchema>;
export type SponsoredPlacement = z.infer<typeof sponsoredPlacementSchema>;
export type CosmeticPreviewConfig = z.infer<typeof cosmeticPreviewConfigSchema>;
export type CosmeticItem = z.infer<typeof cosmeticItemSchema>;
export type Wallet = z.infer<typeof walletSchema>;
export type OwnedCosmetic = z.infer<typeof ownedCosmeticSchema>;
