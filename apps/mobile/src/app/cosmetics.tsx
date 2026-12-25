import { COSMETIC_TYPES, type CosmeticItem, type CosmeticType } from '@abouelela/shared';
import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';

import { getBillingService } from '@/services/billing';
import { avatarUrlFor } from '@/services/account/avatarService';
import { useMyProfile } from '@/features/account/hooks';
import { initialsOf } from '@/domain/account/avatar';
import { PlayerCard } from '@/components/cosmetics/PlayerCard';
import { CoinsPill, XpBar } from '@/components/cosmetics/WalletPills';
import { Text } from '@/components/ui/AppText';
import { BrandBanner } from '@/components/ui/BrandBanner';
import { CategoryTabs } from '@/components/ui/CategoryTabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { SkeletonList } from '@/components/ui/Skeleton';
import { adOffer, canBuy, cosmeticName } from '@/domain/cosmetics/catalog';
import { CosmeticTile } from '@/features/cosmetics/CosmeticTile';
import {
  useAdViews,
  useCosmeticsCatalogue,
  useEquipCosmetic,
  useLoadout,
  useOwnedCosmetics,
  useWallet,
  usePurchaseCosmetic,
  useWatchAd,
} from '@/features/cosmetics/hooks';
import { getAdsService } from '@/services/ads';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { isRTL } from '@/lib/rtl';
import { CosmeticsError } from '@/repositories';
import { analytics } from '@/services/analytics';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

type Feedback = { tone: 'success' | 'danger' | 'info'; text: string } | null;

export default function CosmeticsShopScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const insets = useSafeAreaInsets();
  const { userId } = useAuthSession();
  const catalogue = useCosmeticsCatalogue();
  const owned = useOwnedCosmetics();
  const wallet = useWallet();
  const profile = useMyProfile();
  const store = useQuery({ queryKey: ['billing', 'available'], queryFn: () => getBillingService().isAvailable(), staleTime: Infinity });
  const { loadout, hasPreview } = useLoadout();
  const preview = useCosmeticPreviewStore((s) => s.preview);
  const setPreview = useCosmeticPreviewStore((s) => s.setPreview);
  const clearPreview = useCosmeticPreviewStore((s) => s.clearPreview);
  const purchase = usePurchaseCosmetic();
  const equip = useEquipCosmetic();
  const adViews = useAdViews();
  const watchAd = useWatchAd();
  const [type, setType] = useState<CosmeticType>('avatar_border');
  const [picked, setSelected] = useState<CosmeticItem | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  // Leaving the shop drops try-on items so the profile shows what is really equipped.
  useEffect(() => () => clearPreview(), [clearPreview]);

  const ownedIds = useMemo(() => new Set((owned.data ?? []).map((o) => o.cosmeticId)), [owned.data]);
  const equippedIds = useMemo(() => new Set((owned.data ?? []).filter((o) => o.isEquipped).map((o) => o.cosmeticId)), [owned.data]);
  const isOwned = (item: CosmeticItem) => ownedIds.has(item.id) || ownedIds.has(item.slug);
  const isEquipped = (item: CosmeticItem) => equippedIds.has(item.id) || equippedIds.has(item.slug);
  const items = useMemo(() => (catalogue.data ?? []).filter((i) => i.type === type), [catalogue.data, type]);
  // Follow the catalogue, so a refreshed price also updates the buy button.
  const selected = picked ? (catalogue.data?.find((i) => i.id === picked.id) ?? picked) : null;

  const tryOn = (item: CosmeticItem) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setFeedback(null);
    setSelected(item);
    if (preview[item.type] === item.slug) {
      clearPreview(item.type);
      return;
    }
    setPreview(item.type, item.slug);
    analytics.track({ name: 'cosmetic_previewed', slug: item.slug, type: item.type });
  };

  const fail = (error: unknown) => {
    const code = error instanceof CosmeticsError ? error.code : 'network';
    setFeedback({ tone: 'danger', text: t(`cosmetics.errors.${code}`) });
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  const onBuy = (item: CosmeticItem) =>
    purchase.mutate(item, {
      onSuccess: (outcome) => {
        if (outcome === 'cancelled') return;
        if (outcome === 'unlocked') {
          setFeedback({ tone: 'success', text: t('cosmetics.purchaseDone') });
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return;
        }
        if (outcome === 'verifying') {
          setFeedback({ tone: 'success', text: t('cosmetics.purchaseVerifying') });
          if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return;
        }
        setFeedback({ tone: outcome === 'store_unavailable' ? 'info' : 'danger', text: t(outcome === 'store_unavailable' ? 'cosmetics.storeSoon' : 'cosmetics.errors.network') });
      },
      onError: fail,
    });

  const onWatch = (item: CosmeticItem) =>
    watchAd.mutate(item, {
      onSuccess: (result) => {
        if (result === 'dismissed') return;
        setFeedback({ tone: result === 'watched' ? 'success' : 'info', text: t(result === 'watched' ? 'cosmetics.adCounted' : 'cosmetics.adUnavailable') });
      },
      onError: fail,
    });

  const onEquip = (item: CosmeticItem) => equip.mutate(item, { onError: fail });

  const BackIcon = isRTL() ? ArrowRight : ArrowLeft;
  const coins = wallet.data?.coinsBalance ?? null;
  const check = selected ? canBuy(selected, { signedIn: Boolean(userId), coins: coins ?? 0, owned: owned.data ?? [] }) : null;

  const offer = selected
    ? adOffer(selected, { signedIn: Boolean(userId), adsAvailable: getAdsService().isAvailable(), owned: owned.data ?? [], views: adViews.data ?? {} })
    : null;

  const actionBar = selected ? (
    <View style={[styles.actionBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      <View style={styles.flex}>
        <Text style={styles.selectedName} numberOfLines={1}>
          {cosmeticName(selected, locale)}
        </Text>
        {selected.priceEgp !== null && !isOwned(selected) ? (
          <Text style={styles.hint}>
            {t('cosmetics.buyEgp', { price: selected.priceEgp })} · {t('cosmetics.googlePlay')}
          </Text>
        ) : null}
      </View>
      {offer ? (
        <GradientButton label={t('cosmetics.watchAd', { watched: offer.watched, needed: offer.needed })} variant="ghost" onPress={() => onWatch(selected)} disabled={watchAd.isPending} />
      ) : null}
      {isOwned(selected) ? (
        isEquipped(selected) ? (
          <View style={styles.equippedPill}>
            <Text style={styles.equippedText}>{t('cosmetics.equipped')}</Text>
          </View>
        ) : (
          <GradientButton label={t('cosmetics.equip')} onPress={() => onEquip(selected)} disabled={equip.isPending} />
        )
      ) : check?.ok && check.via !== 'coins' && store.data !== true ? (
        <GradientButton label={t('cosmetics.storeSoonShort')} variant="ghost" disabled />
      ) : check?.ok ? (
        <GradientButton
          label={
            check.via === 'coins'
              ? t('cosmetics.buyCoins', { price: selected.priceCoins?.toLocaleString('en-US') })
              : t('cosmetics.buyInStore', { price: selected.priceEgp })
          }
          variant="gold"
          onPress={() => onBuy(selected)}
          disabled={purchase.isPending}
        />
      ) : check?.reason === 'insufficient_coins' ? (
        <GradientButton label={t('cosmetics.notEnoughCoins')} variant="ghost" disabled />
      ) : check?.reason === 'sign_in_required' ? (
        <GradientButton label={t('cosmetics.signInToBuy')} variant="ghost" onPress={() => setFeedback({ tone: 'info', text: t('cosmetics.errors.sign_in_required') })} />
      ) : selected.unlock ? (
        <GradientButton label={t('cosmetics.openInProfile')} variant="gold" onPress={() => router.navigate('/profile' as Href)} />
      ) : (
        <GradientButton label={t('cosmetics.notForSale')} variant="ghost" disabled />
      )}
    </View>
  ) : null;

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel={t('heroDetail.back')} style={styles.back}>
          <BackIcon size={20} color={colors.text} />
        </Pressable>
        <View style={styles.flex} />
        <CoinsPill coins={coins} />
      </View>

      <BrandBanner image="cosmeticsStore" style={styles.banner} contentStyle={styles.bannerContent} scrimReach={0.7}>
        <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.eyebrow}>
          <Text style={styles.eyebrowText}>{t('cosmetics.bannerEyebrow')}</Text>
        </LinearGradient>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
          {t('cosmetics.title')}
        </Text>
        <Text style={styles.subtitle} numberOfLines={3}>
          {t('cosmetics.subtitle')}
        </Text>
      </BrandBanner>

      <View style={styles.previewHead}>
        <Text style={styles.section}>{t('cosmetics.livePreview')}</Text>
        {hasPreview ? (
          <Pressable onPress={() => clearPreview()} accessibilityRole="button" style={styles.reset}>
            <RotateCcw size={13} color={colors.textSecondary} />
            <Text style={styles.resetText}>{t('cosmetics.resetPreview')}</Text>
          </Pressable>
        ) : null}
      </View>
      <PlayerCard
        displayName={userId ? (profile.data?.displayName ?? t('profile.player')) : t('profile.guest')}
        initials={userId && profile.data ? initialsOf(profile.data.displayName) : undefined}
        avatarUri={userId ? avatarUrlFor(profile.data?.avatarPath) : null}
        subtitle={userId ? undefined : t('cosmetics.guestWallet')}
        loadout={loadout}
        previewLabel={hasPreview ? t('cosmetics.previewing') : null}
      />
      <View style={styles.xpRow}>
        <XpBar xp={wallet.data?.xpBalance ?? null} />
      </View>

      {feedback ? (
        <View style={[styles.feedback, styles[feedback.tone]]} accessibilityLiveRegion="polite">
          <Text style={styles.feedbackText}>{feedback.text}</Text>
        </View>
      ) : null}

      <CategoryTabs<CosmeticType>
        tabs={COSMETIC_TYPES.map((value) => ({ value, label: t(`cosmetics.types.${value}`) }))}
        value={type}
        onChange={(next) => {
          setType(next);
          setSelected(null);
        }}
      />
    </View>
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        {catalogue.isPending ? (
          <View style={styles.pad}>
            <SkeletonList count={4} columns={2} variant="item" accessibilityLabel={t('common.loading')} />
          </View>
        ) : catalogue.isError ? (
          <View style={styles.pad}>
            <ErrorState onRetry={() => void catalogue.refetch()} />
          </View>
        ) : (
          <FlashList
            data={items}
            numColumns={2}
            keyExtractor={(item) => item.id}
            extraData={{ preview, ownedIds, equippedIds }}
            renderItem={({ item }) => (
              <View style={styles.cell}>
                <CosmeticTile
                  item={item}
                  owned={isOwned(item)}
                  equipped={isEquipped(item)}
                  previewing={preview[item.type] === item.slug}
                  onPress={tryOn}
                />
              </View>
            )}
            ListHeaderComponent={header}
            ListHeaderComponentStyle={styles.listHeader}
            ListEmptyComponent={<EmptyState icon="sparkles-outline" title={t('common.emptyTitle')} />}
            contentContainerStyle={styles.list}
          />
        )}
        {actionBar}
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  pad: { padding: spacing.lg },
  list: { paddingHorizontal: spacing.md, paddingBottom: 120 },
  listHeader: { paddingHorizontal: spacing.xs, paddingTop: spacing.lg, paddingBottom: spacing.md },
  cell: { padding: spacing.xs },
  header: { gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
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
  banner: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.glowBorder },
  // Text keeps to the reading side; the trailing part shows the frames artwork.
  bannerContent: { minHeight: 168, width: '64%', minWidth: 200, justifyContent: 'center', gap: spacing.xs, padding: spacing.lg, alignItems: 'flex-start' },
  eyebrow: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  eyebrowText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black, letterSpacing: 1, textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, textAlign: 'left', alignSelf: 'stretch' },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left', alignSelf: 'stretch' },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  resetText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  xpRow: { flexDirection: 'row' },
  feedback: { borderRadius: radius.md, borderWidth: 1, padding: spacing.sm },
  success: { borderColor: 'rgba(16,185,129,0.5)', backgroundColor: 'rgba(16,185,129,0.1)' },
  danger: { borderColor: 'rgba(239,68,68,0.5)', backgroundColor: 'rgba(239,68,68,0.1)' },
  info: { borderColor: colors.glowBorder, backgroundColor: 'rgba(124,58,237,0.1)' },
  feedbackText: { color: colors.text, fontSize: fontSize.sm, textAlign: 'left' },
  actionBar: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: 'rgba(18,16,30,0.97)',
    borderTopWidth: 1,
    borderTopColor: colors.glowBorder,
  },
  selectedName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  equippedPill: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.success, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  equippedText: { color: colors.success, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
