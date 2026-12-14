import { partnerOfferSchema, partnerSchema, sponsoredPlacementSchema, type PartnerOffer } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { buildOfferFeed, daysLeft, discountBadge, isEndingSoon, isOfferLive, partnerGovernorates, placementsForSlot, savingsEgp } from '../offers';

const raw = JSON.parse(
  readFileSync(new URL('../../../../../../packages/shared/seed/sample-partners.json', import.meta.url), 'utf8'),
) as { partners: unknown[]; offers: unknown[]; placements: unknown[] };
const partners = raw.partners.map((p) => partnerSchema.parse(p));
const offers = raw.offers.map((o) => partnerOfferSchema.parse(o));
const placements = raw.placements.map((p) => sponsoredPlacementSchema.parse(p));
const NOW = new Date('2026-12-14T12:00:00Z');

const offer = (patch: Partial<PartnerOffer>): PartnerOffer => ({ ...offers[0]!, ...patch });

describe('offers domain', () => {
  it('sample catalogue is valid and flagged as sample', () => {
    assert.ok(partners.length >= 3 && offers.length >= 5);
    assert.ok([...partners, ...offers].every((x) => x.isSample));
    assert.ok(partners.every((p) => /Sample|تجريبي/.test(p.name.en + p.name.ar)));
  });

  it('live window and days left', () => {
    assert.equal(isOfferLive(offer({ startsAt: '2027-01-01T00:00:00Z' }), NOW), false);
    assert.equal(isOfferLive(offer({ endsAt: '2026-12-14T11:59:59Z' }), NOW), false);
    assert.equal(isOfferLive(offer({ endsAt: null }), NOW), true);
    assert.equal(daysLeft(offer({ endsAt: '2026-12-16T12:00:00Z' }), NOW), 2);
    assert.equal(daysLeft(offer({ endsAt: '2026-12-01T00:00:00Z' }), NOW), 0);
    assert.equal(daysLeft(offer({ endsAt: null }), NOW), null);
    assert.equal(isEndingSoon(offer({ endsAt: '2026-12-16T12:00:00Z' }), NOW), true);
  });

  it('discount badges and savings', () => {
    assert.deepEqual(discountBadge(offer({ discountType: 'percent', discountValue: 10 })), { kind: 'percent', value: 10 });
    assert.deepEqual(discountBadge(offer({ discountType: 'fixed_egp', discountValue: 75 })), { kind: 'fixed', value: 75 });
    assert.deepEqual(discountBadge(offer({ discountType: 'bundle', priceEgp: 60, originalPriceEgp: 120 })), { kind: 'bundle', percentOff: 50 });
    assert.deepEqual(discountBadge(offer({ discountType: 'gift' })), { kind: 'gift' });
    assert.equal(savingsEgp({ priceEgp: 275, originalPriceEgp: 350 }), 75);
    assert.equal(savingsEgp({ priceEgp: 300, originalPriceEgp: 200 }), null);
  });

  it('feed joins partners, filters and searches in Arabic', () => {
    const all = buildOfferFeed(offers, partners, {}, NOW);
    assert.equal(all.length, offers.length);
    assert.ok(buildOfferFeed(offers, partners, { category: 'diamonds' }, NOW).every((x) => x.offer.category === 'diamonds'));
    assert.ok(buildOfferFeed(offers, partners, { governorate: 'Giza' }, NOW).every((x) => x.partner.governorate === 'Giza'));
    assert.ok(buildOfferFeed(offers, partners, { verifiedOnly: true }, NOW).every((x) => x.partner.isVerified));
    assert.ok(buildOfferFeed(offers, partners, { query: 'دايموند' }, NOW).some((x) => x.offer.category === 'diamonds'));
    assert.equal(buildOfferFeed(offers, [], {}, NOW).length, 0, 'orphan offers are dropped');
  });

  it('placements by slot and priority, with hero targeting', () => {
    const home = placementsForSlot(placements, 'home_banner', { now: NOW });
    assert.equal(home.length, 1);
    const targeted = { ...placements[0]!, id: 'p-hero', slot: 'hero_detail' as const, heroId: 'layla' };
    assert.equal(placementsForSlot([targeted], 'hero_detail', { heroId: 'saber', now: NOW }).length, 0);
    assert.equal(placementsForSlot([targeted], 'hero_detail', { heroId: 'layla', now: NOW }).length, 1);
    assert.deepEqual(partnerGovernorates(partners), ['Alexandria', 'Cairo', 'Giza']);
  });
});
