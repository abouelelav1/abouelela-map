import { CLICK_SOURCES, type ClickSource } from '@abouelela/shared';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, Clock, Copy, ExternalLink, MapPin, MessageCircle, Store } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { AssetImage } from '@/components/ui/AssetImage';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import { SkeletonList } from '@/components/ui/Skeleton';
import { daysLeft, discountBadge, isOfferLive, savingsEgp } from '@/domain/partners/offers';
import { usePartnersCatalog, useTrackOfferClick } from '@/features/partners/hooks';
import { discountLabel, expiryLabel, governorateLabel } from '@/features/partners/format';
import { OfferArt } from '@/features/partners/OfferCard';
import { useLocale } from '@/hooks/useLocale';
import { useLocalized } from '@/hooks/useLocalized';
import { isRTL } from '@/lib/rtl';
import { analytics } from '@/services/analytics';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const asSource = (v: string | undefined): ClickSource =>
  (CLICK_SOURCES as readonly string[]).includes(v ?? '') ? (v as ClickSource) : 'offer_detail';

export default function OfferDetailScreen() {
  const { t } = useTranslation();
  const tx = useLocalized();
  const { locale } = useLocale();
  const params = useLocalSearchParams<{ offerId: string; source?: string; placementId?: string }>();
  const { data, isPending, isError, refetch } = usePartnersCatalog();
  const trackClick = useTrackOfferClick();
  const [copied, setCopied] = useState(false);
  const viewed = useRef(false);

  const entry = useMemo(() => {
    const offer = data?.offers.find((o) => o.id === params.offerId);
    const partner = offer ? data?.partners.find((p) => p.id === offer.partnerId) : undefined;
    return offer && partner && isOfferLive(offer) ? { offer, partner } : null;
  }, [data, params.offerId]);

  useEffect(() => {
    if (!entry || viewed.current) return;
    viewed.current = true;
    analytics.track({ name: 'offer_viewed', offerId: entry.offer.id, partnerId: entry.partner.id, sample: entry.offer.isSample });
  }, [entry]);

  const BackIcon = isRTL() ? ArrowRight : ArrowLeft;
  const backButton = (
    <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('heroDetail.back')} style={styles.back}>
      <BackIcon size={20} color={colors.text} />
    </Pressable>
  );

  if (isPending || isError || !entry) {
    return (
      <GradientBackground>
        <SafeAreaView style={styles.root}>
          <View style={styles.pad}>
            {backButton}
            {isPending ? (
              <SkeletonList count={3} accessibilityLabel={t('common.loading')} />
            ) : isError ? (
              <ErrorState onRetry={() => void refetch()} />
            ) : (
              <EmptyState icon="pricetag-outline" title={t('stores.detail.notFoundTitle')} message={t('stores.detail.notFoundBody')} />
            )}
          </View>
        </SafeAreaView>
      </GradientBackground>
    );
  }

  const { offer, partner } = entry;
  const sample = offer.isSample || partner.isSample;
  const saved = savingsEgp(offer);
  const source = asSource(params.source);
  const placementId = params.placementId ?? null;

  const haptic = () => {
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const copyCode = async () => {
    if (!offer.promoCode || sample) return;
    await Clipboard.setStringAsync(offer.promoCode);
    haptic();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    analytics.track({ name: 'promo_code_copied', offerId: offer.id });
    trackClick({ offerId: offer.id, source, placementId, sample });
  };

  const openLink = (url: string | null) => {
    trackClick({ offerId: offer.id, source, placementId, sample });
    if (url && !sample) void Linking.openURL(url);
  };

  const whatsappUrl = partner.whatsappE164 ? `https://wa.me/${partner.whatsappE164.replace(/^\+/, '')}` : null;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          {backButton}

          <GradientCard variant="highlight" contentStyle={styles.hero}>
            <OfferArt offer={offer} size={112} />
            <View style={styles.heroText}>
              <View style={styles.row}>
                <View style={styles.ribbon}>
                  <Text style={styles.ribbonText}>{discountLabel(discountBadge(offer), t)}</Text>
                </View>
                {sample ? (
                  <View style={styles.sample}>
                    <Text style={styles.sampleText}>{t('stores.sample')}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.title} accessibilityRole="header">
                {tx(offer.title)}
              </Text>
              <View style={styles.row}>
                <Clock size={13} color={colors.textSecondary} />
                <Text style={styles.meta}>{expiryLabel(daysLeft(offer), t)}</Text>
              </View>
            </View>
          </GradientCard>

          {offer.priceEgp !== null ? (
            <View style={styles.priceRow}>
              <Text numeric style={styles.price}>
                {offer.priceEgp}
              </Text>
              <Text style={styles.priceUnit}>EGP</Text>
              {offer.originalPriceEgp !== null && offer.originalPriceEgp > offer.priceEgp ? (
                <Text numeric style={styles.oldPrice}>
                  {offer.originalPriceEgp}
                </Text>
              ) : null}
              {saved ? (
                <View style={styles.save}>
                  <Text style={styles.saveText}>{t('stores.save', { value: saved })}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          <Text style={styles.body}>{tx(offer.description)}</Text>

          {sample ? <Text style={styles.sampleNote}>{t('stores.detail.sampleNote')}</Text> : null}

          {offer.promoCode ? (
            <GradientCard contentStyle={styles.codeCard}>
              <Text style={styles.label}>{t('stores.detail.promoCode')}</Text>
              <View style={styles.codeRow}>
                <View style={styles.codeBox}>
                  <Text numeric style={styles.code} selectable={!sample}>
                    {offer.promoCode}
                  </Text>
                </View>
                <Pressable
                  onPress={() => void copyCode()}
                  disabled={sample}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: sample }}
                  style={({ pressed }) => [styles.copy, pressed && styles.pressed, sample && styles.disabled]}
                >
                  {copied ? <Check size={16} color={colors.success} /> : <Copy size={16} color={colors.text} />}
                  <Text style={styles.copyText}>{copied ? t('stores.detail.copied') : t('stores.detail.copy')}</Text>
                </Pressable>
              </View>
              <Text style={styles.hint}>{t('stores.detail.showInStore')}</Text>
            </GradientCard>
          ) : null}

          {offer.redeemUrl || whatsappUrl || partner.websiteUrl ? (
          <View style={styles.actions}>
            {offer.redeemUrl ? <GradientButton label={t('stores.detail.redeem')} variant="gold" onPress={() => openLink(offer.redeemUrl)} disabled={sample} /> : null}
            {whatsappUrl ? (
              <ActionRow icon={<MessageCircle size={18} color={colors.success} />} label={t('stores.detail.whatsapp')} onPress={() => openLink(whatsappUrl)} disabled={sample} />
            ) : null}
            {partner.websiteUrl ? (
              <ActionRow icon={<ExternalLink size={18} color={colors.primaryHover} />} label={t('stores.detail.website')} onPress={() => openLink(partner.websiteUrl)} disabled={sample} />
            ) : null}
          </View>
          ) : null}

          <GradientCard contentStyle={styles.section}>
            <Text style={styles.label}>{t('stores.detail.about')}</Text>
            <View style={styles.row}>
              <AssetImage
                slot="partnerLogo"
                id={partner.id}
                uri={partner.logoUrl}
                fallback={<Store size={18} color={colors.goldHighlight} />}
                contentFit="contain"
                style={styles.partnerLogo}
              />
              <Text style={styles.partnerName}>{tx(partner.name)}</Text>
              {partner.isVerified ? <BadgeCheck size={16} color={colors.primaryHover} accessibilityLabel={t('stores.verified')} /> : null}
            </View>
            {partner.tagline ? <Text style={styles.meta}>{tx(partner.tagline)}</Text> : null}
            {partner.city || partner.governorate ? (
              <View style={styles.row}>
                <MapPin size={14} color={colors.textSecondary} />
                <Text style={styles.meta}>{[partner.city, partner.governorate && governorateLabel(partner.governorate, locale)].filter(Boolean).join(' · ')}</Text>
              </View>
            ) : null}
          </GradientCard>

          {offer.terms ? (
            <GradientCard contentStyle={styles.section}>
              <Text style={styles.label}>{t('stores.detail.terms')}</Text>
              <Text style={styles.meta}>{tx(offer.terms)}</Text>
            </GradientCard>
          ) : null}

          <Text style={styles.disclaimer}>{t('stores.detail.disclaimer')}</Text>
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function ActionRow({ icon, label, onPress, disabled }: { icon: React.ReactNode; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="link"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.actionRow, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {icon}
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: spacing.lg, gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg },
  heroText: { flex: 1, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  ribbon: { backgroundColor: colors.gold, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  ribbonText: { color: colors.background, fontSize: fontSize.xs, fontWeight: fontWeight.black },
  sample: { borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 6 },
  sampleText: { color: colors.textSecondary, fontSize: 10, fontWeight: fontWeight.bold },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  meta: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left', flexShrink: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  price: { color: colors.goldHighlight, fontSize: 34, fontWeight: fontWeight.bold },
  priceUnit: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  oldPrice: { color: colors.textMuted, fontSize: fontSize.lg, textDecorationLine: 'line-through' },
  save: { backgroundColor: 'rgba(16,185,129,0.14)', borderColor: 'rgba(16,185,129,0.5)', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm },
  saveText: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  body: { color: colors.text, fontSize: fontSize.md, textAlign: 'left' },
  sampleNote: { color: colors.goldHighlight, fontSize: fontSize.sm, textAlign: 'left' },
  codeCard: { padding: spacing.lg, gap: spacing.sm },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  codeBox: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.gold,
    backgroundColor: 'rgba(245,158,11,0.08)',
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  code: { color: colors.goldHighlight, fontSize: fontSize.xl, fontWeight: fontWeight.bold, letterSpacing: 3 },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.gold,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  copyText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  hint: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'left' },
  actions: { gap: spacing.sm },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  actionText: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.semibold },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
  section: { padding: spacing.lg, gap: spacing.sm },
  partnerName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  partnerLogo: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
