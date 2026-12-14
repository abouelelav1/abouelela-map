import type { Partner, PartnerOffer, SponsoredPlacement } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { Megaphone } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { discountBadge } from '@/domain/partners/offers';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, gradients, radius, shadow, spacing } from '@/theme';

import { discountLabel } from './format';
import { OfferArt } from './OfferCard';

interface FeaturedDealCardProps {
  placement: SponsoredPlacement;
  partner: Partner;
  offer: PartnerOffer | null;
  onPress: () => void;
  compact?: boolean;
}

/** Sponsored hero banner (ref 12 season banner): always labelled "Sponsored". */
export function FeaturedDealCard({ placement, partner, offer, onPress, compact }: FeaturedDealCardProps) {
  const { t } = useTranslation();
  const tx = useLocalized();
  const headline = placement.headline ? tx(placement.headline) : offer ? tx(offer.title) : tx(partner.name);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t('stores.sponsored')}: ${headline}`}
      style={({ pressed }) => [styles.card, shadow.glow, pressed && styles.pressed]}
    >
      <LinearGradient colors={['#2E1065', '#12101E', '#09090F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={styles.goldSheen} />
      <View style={styles.body}>
        <View style={styles.tags}>
          <View style={styles.sponsored}>
            <Megaphone size={11} color={colors.goldHighlight} />
            <Text style={styles.sponsoredText}>{t('stores.sponsored')}</Text>
          </View>
          {offer?.isSample || partner.isSample ? (
            <View style={styles.sample}>
              <Text style={styles.sampleText}>{t('stores.sample')}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.headline} numberOfLines={2}>
          {headline}
        </Text>
        <Text style={styles.partner} numberOfLines={1}>
          {tx(partner.name)}
        </Text>
        {!compact ? (
          <View style={styles.footer}>
            {offer ? (
              <LinearGradient colors={gradients.gold} style={styles.ribbon}>
                <Text style={styles.ribbonText}>{discountLabel(discountBadge(offer), t)}</Text>
              </LinearGradient>
            ) : null}
            <GradientButton label={t('stores.viewOffer')} variant="primary" style={styles.cta} />
          </View>
        ) : null}
      </View>
      {offer ? <OfferArt offer={offer} size={compact ? 64 : 92} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.9 },
  goldSheen: { position: 'absolute', width: 180, height: 180, borderRadius: 90, end: -60, top: -70, backgroundColor: 'rgba(245,158,11,0.16)' },
  body: { flex: 1, gap: spacing.xs },
  tags: { flexDirection: 'row', gap: spacing.xs },
  sponsored: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.55)',
    backgroundColor: colors.chip,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  sponsoredText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  sample: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  sampleText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  headline: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  partner: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  ribbon: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  ribbonText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  cta: { flexShrink: 1 },
});
