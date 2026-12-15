import type { Partner, PartnerOffer } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { BadgeCheck, Clock, Coffee, Cpu, Gem, Headphones, MapPin, Package, Smartphone, Trophy, Wifi, type LucideIcon } from 'lucide-react-native';
import { memo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { AssetImage } from '@/components/ui/AssetImage';
import { daysLeft, discountBadge, isEndingSoon } from '@/domain/partners/offers';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

import { discountLabel, expiryLabel, governorateLabel } from './format';

export const CATEGORY_ICONS: Record<PartnerOffer['category'], LucideIcon> = {
  diamonds: Gem,
  gaming_gear: Headphones,
  mobile_accessories: Smartphone,
  internet_bundle: Wifi,
  cafe_time: Coffee,
  tournament_entry: Trophy,
  other: Package,
};

export const CATEGORY_COLORS: Record<PartnerOffer['category'], string> = {
  diamonds: '#38BDF8',
  gaming_gear: '#A855F7',
  mobile_accessories: '#F97316',
  internet_bundle: '#10B981',
  cafe_time: '#FBBF24',
  tournament_entry: '#EF4444',
  other: '#94A3B8',
};

/** Square offer art: bundled `assets/images/offers/<id>` or remote image, otherwise a category emblem on a tinted gradient. */
export function OfferArt({ offer, size }: { offer: PartnerOffer; size: number }) {
  const Icon = CATEGORY_ICONS[offer.category] ?? Cpu;
  const tint = CATEGORY_COLORS[offer.category];
  return (
    <View style={[styles.art, { width: size, height: size, borderColor: `${tint}66` }]}>
      <LinearGradient colors={[`${tint}55`, '#12101E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <AssetImage
        slot="offer"
        id={offer.id}
        uri={offer.imageUrl}
        fallback={<Icon size={size * 0.44} color={tint} strokeWidth={1.8} />}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

interface OfferCardProps {
  offer: PartnerOffer;
  partner: Partner;
  onPress: (offer: PartnerOffer) => void;
}

/** Row card for the offers feed (ref 12 reward-row layout). */
export const OfferCard = memo(function OfferCard({ offer, partner, onPress }: OfferCardProps) {
  const { t } = useTranslation();
  const tx = useLocalized();
  const { locale } = useLocale();
  const badge = discountLabel(discountBadge(offer), t);
  const soon = isEndingSoon(offer);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tx(offer.title)}, ${tx(partner.name)}, ${badge}`}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync();
        onPress(offer);
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <LinearGradient colors={gradients.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <OfferArt offer={offer} size={76} />
      <View style={styles.body}>
        <View style={styles.topRow}>
          <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.ribbon}>
            <Text style={styles.ribbonText} numberOfLines={1}>
              {badge}
            </Text>
          </LinearGradient>
          {offer.isSample ? (
            <View style={styles.sample}>
              <Text style={styles.sampleText}>{t('stores.sample')}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {tx(offer.title)}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.partner} numberOfLines={1}>
            {tx(partner.name)}
          </Text>
          {partner.isVerified ? <BadgeCheck size={14} color={colors.primaryHover} /> : null}
        </View>
        <View style={styles.metaRow}>
          {partner.city || partner.governorate ? (
            <View style={styles.meta}>
              <MapPin size={12} color={colors.textSecondary} />
              <Text style={styles.metaText} numberOfLines={1}>
                {[partner.city, partner.governorate && governorateLabel(partner.governorate, locale)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ) : null}
          <View style={styles.meta}>
            <Clock size={12} color={soon ? colors.danger : colors.textSecondary} />
            <Text style={[styles.metaText, soon && { color: colors.danger }]}>{expiryLabel(daysLeft(offer), t)}</Text>
          </View>
        </View>
      </View>
      {offer.priceEgp !== null ? (
        <View style={styles.price}>
          <Text numeric style={styles.priceValue}>
            {offer.priceEgp}
          </Text>
          <Text style={styles.priceUnit}>EGP</Text>
          {offer.originalPriceEgp !== null && offer.originalPriceEgp > offer.priceEgp ? (
            <Text numeric style={styles.priceOld}>
              {offer.originalPriceEgp}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  art: { borderRadius: radius.md, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 3 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  ribbon: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  ribbonText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  sample: { borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 6 },
  sampleText: { color: colors.textSecondary, fontSize: 10, fontWeight: fontWeight.bold },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  partner: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, flexShrink: 1, textAlign: 'left' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { color: colors.textSecondary, fontSize: fontSize.xs },
  price: { alignItems: 'center', minWidth: 48 },
  priceValue: { color: colors.goldHighlight, fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  priceUnit: { color: colors.textSecondary, fontSize: 10, fontWeight: fontWeight.bold },
  priceOld: { color: colors.textMuted, fontSize: fontSize.xs, textDecorationLine: 'line-through' },
});
