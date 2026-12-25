import type { CosmeticItem } from '@abouelela/shared';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, RotateCcw, UserRound } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Image } from 'expo-image';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';

import { LiveSkinStage } from '@/components/avatar/LiveSkinStage';
import { Nameplate } from '@/components/avatar/Nameplate';
import { PlayerFigure } from '@/components/avatar/PlayerFigure';
import { STAGE_RATIO } from '@/components/avatar/AvatarStage';
import { StyledName } from '@/components/avatar/StyledName';
import { AvatarFrame } from '@/components/cosmetics/AvatarFrame';
import { BannerArt, CosmeticBadge, ThemeBackdrop, TitlePlate } from '@/components/cosmetics/CosmeticVisuals';
import { CoinsPill } from '@/components/cosmetics/WalletPills';
import { Text } from '@/components/ui/AppText';
import { CategoryTabs } from '@/components/ui/CategoryTabs';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { SkeletonList } from '@/components/ui/Skeleton';
import { adOffer, canBuy, cosmeticName, itemState } from '@/domain/cosmetics/catalog';
import { initialsOf } from '@/domain/account/avatar';
import { SHOP_TABS, shopItems, shopStep, type GenderFilter, type ShopTab } from '@/domain/cosmetics/look';
import { useMyProfile } from '@/features/account/hooks';
import { CosmeticTile } from '@/features/cosmetics/CosmeticTile';
import { useAdViews, useCosmeticsCatalogue, useEquipCosmetic, useOwnedCosmetics, usePurchaseCosmetic, useUnequipCosmetic, useWallet, useWatchAd } from '@/features/cosmetics/hooks';
import { usePlayerCosmetics } from '@/features/cosmetics/usePlayerCosmetics';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { isRTL } from '@/lib/rtl';
import { CosmeticsError } from '@/repositories';
import { avatarUrlFor } from '@/services/account/avatarService';
import { getAdsService } from '@/services/ads';
import { analytics } from '@/services/analytics';
import { getBillingService } from '@/services/billing';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';

type Feedback = { tone: 'success' | 'danger' | 'info'; text: string } | null;
const GENDERS = ['all', 'male', 'female'] as const satisfies readonly GenderFilter[];
const buzz = (type: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(type);
};

export default function StyleShopScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { userId } = useAuthSession();
  const signedIn = Boolean(userId);
  const catalogue = useCosmeticsCatalogue();
  const owned = useOwnedCosmetics();
  const wallet = useWallet();
  const store = useQuery({ queryKey: ['billing', 'available'], queryFn: () => getBillingService().isAvailable(), staleTime: Infinity });
  const preview = useCosmeticPreviewStore((s) => s.preview);
  const setPreview = useCosmeticPreviewStore((s) => s.setPreview);
  const clearPreview = useCosmeticPreviewStore((s) => s.clearPreview);
  const purchase = usePurchaseCosmetic();
  const equip = useEquipCosmetic();
  const takeOff = useUnequipCosmetic();
  const adViews = useAdViews();
  const watchAd = useWatchAd();
  const asked = useLocalSearchParams<{ tab?: string }>().tab;
  const [tab, setTab] = useState<ShopTab>(SHOP_TABS.find((x) => x === asked) ?? 'skin');
  const [gender, setGender] = useState<GenderFilter>('all');
  const [picked, setPicked] = useState<CosmeticItem | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  // Leaving the shop drops try-on items, so the profile and Home show what is really equipped.
  useEffect(() => () => clearPreview(), [clearPreview]);

  const ownedList = useMemo(() => owned.data ?? [], [owned.data]);
  const coins = wallet.data?.coinsBalance ?? null;
  const stateOf = (item: CosmeticItem) => itemState(item, { owned: ownedList, progress: null, coins: coins ?? 0 });
  const items = useMemo(() => shopItems(catalogue.data ?? [], tab, gender), [catalogue.data, tab, gender]);
  // Follow the catalogue, so a refreshed price also updates the buy button.
  const selected = picked ? (catalogue.data?.find((i) => i.id === picked.id) ?? picked) : null;

  const tryOn = (item: CosmeticItem) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setFeedback(null);
    clearPreview();
    if (picked?.id === item.id) {
      setPicked(null);
      return;
    }
    setPicked(item);
    setPreview(item.type, item.slug);
    analytics.track({ name: 'cosmetic_previewed', slug: item.slug, type: item.type });
  };
  const reset = () => {
    clearPreview();
    setPicked(null);
    setFeedback(null);
  };

  const fail = (error: unknown) => {
    setFeedback({ tone: 'danger', text: t(`cosmetics.errors.${error instanceof CosmeticsError ? error.code : 'network'}`) });
    buzz(Haptics.NotificationFeedbackType.Error);
  };
  const onBuy = (item: CosmeticItem) =>
    purchase.mutate(item, {
      onSuccess: (outcome) => {
        if (outcome === 'cancelled') return;
        if (outcome === 'unlocked' || outcome === 'verifying') {
          setFeedback({ tone: 'success', text: t(outcome === 'unlocked' ? 'cosmetics.purchaseDone' : 'cosmetics.purchaseVerifying') });
          buzz(Haptics.NotificationFeedbackType.Success);
          return;
        }
        setFeedback({ tone: outcome === 'store_unavailable' ? 'info' : 'danger', text: t(outcome === 'store_unavailable' ? 'cosmetics.storeSoon' : 'cosmetics.errors.network') });
      },
      onError: fail,
    });
  const onEquip = (item: CosmeticItem) => {
    setFeedback(null);
    equip.mutate(item, { onSuccess: () => buzz(Haptics.NotificationFeedbackType.Success), onError: fail });
  };
  const onWatch = (item: CosmeticItem) =>
    watchAd.mutate(item, {
      onSuccess: (result) => {
        if (result === 'dismissed') return;
        setFeedback({ tone: result === 'watched' ? 'success' : 'info', text: t(result === 'watched' ? 'cosmetics.adCounted' : 'cosmetics.adUnavailable') });
      },
      onError: fail,
    });

  const button = (item: CosmeticItem) => {
    if (!signedIn) return <GradientButton label={t('cosmetics.signIn')} variant="gold" onPress={() => router.push('/auth/login' as Href)} />;
    if (owned.isPending || wallet.isPending) return <GradientButton label="…" variant="ghost" disabled />;
    const state = stateOf(item);
    const step = shopStep(state);
    if (step === 'equipped')
      return (
        <View style={styles.row}>
          <Pressable onPress={() => takeOff.mutate(item, { onError: fail })} disabled={takeOff.isPending} accessibilityRole="button" style={styles.takeOff}>
            <Text style={styles.takeOffText}>{t('cosmetics.takeOff')}</Text>
          </Pressable>
          <View style={styles.equipped}>
            <Check size={16} color={colors.success} />
            <Text style={styles.equippedText}>{t('cosmetics.equipped')}</Text>
          </View>
        </View>
      );
    if (step === 'equip') return <GradientButton label={t('cosmetics.equip')} onPress={() => onEquip(item)} disabled={equip.isPending} />;
    if (step === 'buy') return <GradientButton label={t('cosmetics.buyFor', { price: item.priceCoins?.toLocaleString('en-US') })} variant="gold" onPress={() => onBuy(item)} disabled={purchase.isPending} />;
    if (step === 'short' && state.kind === 'coins') return <GradientButton label={t('cosmetics.missing', { count: state.price - state.have })} variant="ghost" disabled />;
    if (canBuy(item, { signedIn, coins: coins ?? 0, owned: ownedList }).ok)
      return store.data === true ? (
        <GradientButton label={t('cosmetics.buyInStore', { price: item.priceEgp })} variant="gold" onPress={() => onBuy(item)} disabled={purchase.isPending} />
      ) : (
        <GradientButton label={t('cosmetics.storeSoonShort')} variant="ghost" disabled />
      );
    return <GradientButton label={t('cosmetics.notForSale')} variant="ghost" disabled />;
  };
  const offer = selected ? adOffer(selected, { signedIn, adsAvailable: getAdsService().isAvailable(), owned: ownedList, views: adViews.data ?? {} }) : null;
  const BackIcon = isRTL() ? ArrowRight : ArrowLeft;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={styles.top}>
          <View style={styles.titleRow}>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel={t('heroDetail.back')} style={styles.back}>
              <BackIcon size={20} color={colors.text} />
            </Pressable>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              {t('cosmetics.title')}
            </Text>
            <CoinsPill coins={coins} />
          </View>
          <LivePreview onReset={picked ? reset : undefined} />
          <CategoryTabs<ShopTab>
            tabs={SHOP_TABS.map((value) => ({ value, label: t(`cosmetics.tabs.${value}`) }))}
            value={tab}
            onChange={(next) => {
              setTab(next);
              reset();
            }}
          />
          {tab === 'skin' ? (
            <View style={styles.genders}>
              {GENDERS.map((value) => (
                <Pressable key={value} onPress={() => setGender(value)} accessibilityRole="button" accessibilityState={{ selected: gender === value }} style={[styles.gender, gender === value && styles.genderOn]}>
                  <Text style={[styles.genderText, gender === value && styles.genderTextOn]}>{t(`cosmetics.gender.${value}`)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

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
            // A new list per tab, so each one opens from its top.
            key={`${tab}-${gender}`}
            data={items}
            numColumns={2}
            keyExtractor={(item) => item.id}
            extraData={[preview, ownedList]}
            renderItem={({ item }) => {
              const kind = stateOf(item).kind;
              return (
                <View style={styles.cell}>
                  <CosmeticTile item={item} owned={kind === 'owned' || kind === 'equipped'} equipped={kind === 'equipped'} previewing={preview[item.type] === item.slug} onPress={tryOn} />
                </View>
              );
            }}
            ListEmptyComponent={<EmptyState icon="sparkles-outline" title={t('common.emptyTitle')} />}
            contentContainerStyle={styles.list}
          />
        )}

        {selected ? (
          <ActionBar feedback={feedback}>
            <Text style={styles.selectedName} numberOfLines={2}>
              {cosmeticName(selected, locale)}
            </Text>
            {offer ? <GradientButton label={t('cosmetics.watchAd', { watched: offer.watched, needed: offer.needed })} variant="ghost" onPress={() => onWatch(selected)} disabled={watchAd.isPending} /> : null}
            {button(selected)}
          </ActionBar>
        ) : null}
      </SafeAreaView>
    </GradientBackground>
  );
}

function ActionBar({ feedback, children }: { feedback: Feedback; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: spacing.md + insets.bottom }]}>
      {feedback ? (
        <Text style={[styles.feedback, { color: feedback.tone === 'success' ? colors.success : feedback.tone === 'danger' ? '#FCA5A5' : colors.goldHighlight }]} accessibilityLiveRegion="polite">
          {feedback.text}
        </Text>
      ) : null}
      <View style={styles.barRow}>{children}</View>
    </View>
  );
}

/** The player's own character and card with the picked item on. It stays in view while the list scrolls. */
function LivePreview({ onReset }: { onReset?: () => void }) {
  const { t } = useTranslation();
  const { userId } = useAuthSession();
  const { height } = useWindowDimensions();
  const profile = useMyProfile();
  const look = usePlayerCosmetics();
  const { card } = look;
  // Small phones keep room for the list.
  const tall = Math.round(Math.min(208, Math.max(150, height * 0.25)));
  const name = userId ? (profile.data?.displayName ?? t('profile.player')) : t('profile.guest');
  const photo = userId ? avatarUrlFor(profile.data?.avatarPath) : null;
  return (
    <ChamferBox corners={look.hasPreview ? colors.goldHighlight : tactical.goldEdge} style={[styles.stage, { height: tall }]}>
      <View style={styles.stageBack}>
        <ThemeBackdrop config={card.profile_theme?.previewConfig} slug={card.profile_theme?.slug} />
        {card.banner ? <BannerArt config={card.banner.previewConfig} slug={card.banner.slug} height={card.banner.previewConfig.particles ? 0 : tall} /> : null}
        <LinearGradient colors={['rgba(9,9,15,0.2)', 'rgba(9,9,15,0.75)']} style={StyleSheet.absoluteFill} />
      </View>
      {look.live !== null ? (
        <View style={[styles.live, { width: Math.round(tall * 0.86), height: tall - 14 }]}>
          <LiveSkinStage videoUrl={look.live} posterImage={<PlayerFigure look={look} width={(tall - 14) / STAGE_RATIO} />} />
        </View>
      ) : (
        <PlayerFigure look={look} width={(tall - 14) / STAGE_RATIO} label={t('cosmetics.livePreview')} />
      )}
      <View style={styles.identity}>
        <AvatarFrame size={58} config={card.avatar_border?.previewConfig} slug={card.avatar_border?.slug} rarity={card.avatar_border?.rarity}>
          {photo ? <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" accessible={false} /> : userId ? <Text style={styles.initials}>{initialsOf(name)}</Text> : <UserRound size={28} color={colors.textSecondary} />}
        </AvatarFrame>
        <View style={styles.nameRow}>
          <Nameplate item={card.nameplate} width={136}>
            <StyledName name={name} item={card.name_style} style={styles.name} />
          </Nameplate>
          {card.badge ? <CosmeticBadge item={card.badge} size={30} /> : null}
        </View>
        {card.title ? <TitlePlate item={card.title} /> : null}
        {onReset ? (
          <Pressable onPress={onReset} accessibilityRole="button" hitSlop={8} style={styles.reset}>
            <RotateCcw size={13} color={colors.goldHighlight} />
            <Text style={styles.resetText}>{t('cosmetics.resetPreview')}</Text>
          </Pressable>
        ) : (
          <Text style={styles.hint}>{t('cosmetics.pick')}</Text>
        )}
      </View>
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: spacing.lg },
  top: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm, gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1, color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.border },
  stage: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  stageBack: { position: 'absolute', top: 6, bottom: 6, left: 6, right: 6, overflow: 'hidden', borderRadius: 6 },
  live: { overflow: 'hidden', borderRadius: 6 },
  identity: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: fontSize.sm, textAlign: 'center' },
  initials: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  photo: { width: '100%', height: '100%' },
  hint: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'center' },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24 },
  resetText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  genders: { flexDirection: 'row', gap: spacing.sm },
  gender: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tactical.steel, borderRadius: 4, backgroundColor: tactical.gunmetal },
  genderOn: { borderColor: colors.goldHighlight, backgroundColor: colors.goldMuted },
  genderText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  genderTextOn: { color: colors.goldHighlight },
  list: { paddingHorizontal: spacing.sm, paddingBottom: 130 },
  cell: { padding: spacing.xs },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: 'rgba(12,13,17,0.98)', borderTopWidth: 1, borderTopColor: tactical.goldEdge },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  selectedName: { flex: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  feedback: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  takeOff: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  takeOffText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  equipped: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.success, paddingHorizontal: spacing.md },
  equippedText: { color: colors.success, fontSize: fontSize.md, fontWeight: fontWeight.bold },
});
