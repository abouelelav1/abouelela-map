import { OFFER_CATEGORIES, type OfferCategory, type PartnerOffer } from '@abouelela/shared';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, Info, WifiOff } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { CategoryTabs } from '@/components/ui/CategoryTabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChips } from '@/components/ui/FilterChips';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { SearchBar } from '@/components/ui/SearchBar';
import { SkeletonList } from '@/components/ui/Skeleton';
import { partnerGovernorates, placementsForSlot } from '@/domain/partners/offers';
import { useOfferFeed } from '@/features/partners/hooks';
import { FeaturedDealCard } from '@/features/partners/FeaturedDealCard';
import { governorateLabel } from '@/features/partners/format';
import { OfferCard } from '@/features/partners/OfferCard';
import { useLocale } from '@/hooks/useLocale';
import { isRTL } from '@/lib/rtl';
import { analytics } from '@/services/analytics';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

type CategoryFilter = 'all' | OfferCategory;

export default function PartnerStoresScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [governorate, setGovernorate] = useState<string[]>([]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [query, setQuery] = useState('');

  const filters = useMemo(
    () => ({ category: category === 'all' ? null : category, governorate: governorate[0] ?? null, verifiedOnly, query }),
    [category, governorate, verifiedOnly, query],
  );
  const { data, feed, isPending, isError, refetch, isRefetching } = useOfferFeed(filters);

  const featured = useMemo(() => {
    if (!data) return null;
    const [placement] = placementsForSlot(data.placements, 'stores_featured');
    if (!placement) return null;
    const partner = data.partners.find((p) => p.id === placement.partnerId);
    const offer = data.offers.find((o) => o.id === placement.offerId) ?? null;
    return partner ? { placement, partner, offer } : null;
  }, [data]);

  const usedCategories = useMemo(
    () => OFFER_CATEGORIES.filter((c) => data?.offers.some((o) => o.category === c)),
    [data],
  );

  const openOffer = (offer: PartnerOffer, source: 'stores_list' | 'stores_featured', placementId?: string) => {
    router.push({ pathname: '/stores/[offerId]', params: { offerId: offer.id, source, ...(placementId ? { placementId } : {}) } });
  };

  const trackFilters = (next: Partial<{ category: CategoryFilter; governorate: string | null }>) =>
    analytics.track({
      name: 'stores_filtered',
      category: (next.category ?? category) === 'all' ? null : (next.category ?? category),
      governorate: next.governorate !== undefined ? next.governorate : (governorate[0] ?? null),
      query: query.length > 0,
    });

  const hasOffers = (data?.offers.length ?? 0) > 0;
  const BackIcon = isRTL() ? ArrowRight : ArrowLeft;

  const header = (
    <View style={styles.headerStack}>
      <View style={styles.titleRow}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel={t('heroDetail.back')} style={styles.back}>
          <BackIcon size={20} color={colors.text} />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.title} accessibilityRole="header">
            {t('stores.title')}
          </Text>
          <Text style={styles.subtitle}>{t('stores.subtitle')}</Text>
        </View>
      </View>

      {data?.source === 'sample' ? (
        <View style={styles.notice}>
          <Info size={14} color={colors.goldHighlight} />
          <Text style={styles.noticeText}>{t('stores.sampleBanner')}</Text>
        </View>
      ) : null}
      {data?.stale ? (
        <View style={styles.notice}>
          <WifiOff size={14} color={colors.warning} />
          <Text style={styles.noticeText}>{t('stores.staleNotice')}</Text>
        </View>
      ) : null}

      {featured ? (
        <FeaturedDealCard
          placement={featured.placement}
          partner={featured.partner}
          offer={featured.offer}
          onPress={() => featured.offer && openOffer(featured.offer, 'stores_featured', featured.placement.id)}
        />
      ) : null}

      <SearchBar value={query} onChangeText={setQuery} placeholder={t('stores.searchPlaceholder')} />

      <CategoryTabs<CategoryFilter>
        tabs={[{ value: 'all', label: t('stores.all') }, ...usedCategories.map((c) => ({ value: c, label: t(`stores.categories.${c}`) }))]}
        value={category}
        onChange={(next) => {
          setCategory(next);
          trackFilters({ category: next });
        }}
      />

      <FilterChips
        options={[
          { value: '__verified', label: t('stores.verifiedOnly'), color: colors.primary },
          ...partnerGovernorates(data?.partners ?? []).map((g) => ({ value: g, label: governorateLabel(g, locale), color: colors.gold })),
        ]}
        selected={[...(verifiedOnly ? ['__verified'] : []), ...governorate]}
        onChange={(next) => {
          setVerifiedOnly(next.includes('__verified'));
          const area = next.filter((v) => v !== '__verified' && !governorate.includes(v));
          const kept = next.filter((v) => v !== '__verified' && governorate.includes(v));
          const nextArea = area.length ? [area[area.length - 1]!] : kept.slice(0, 1);
          setGovernorate(nextArea);
          trackFilters({ governorate: nextArea[0] ?? null });
        }}
      />

      {data ? (
        <Text numeric style={styles.count}>
          {t('stores.offersCount', { count: feed.length })}
        </Text>
      ) : null}
    </View>
  );

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        {isPending ? (
          <View style={styles.pad}>
            {header}
            <SkeletonList count={5} accessibilityLabel={t('common.loading')} />
          </View>
        ) : isError ? (
          <View style={styles.pad}>
            {header}
            <ErrorState onRetry={() => void refetch()} />
          </View>
        ) : (
          <FlashList
            data={feed}
            keyExtractor={(x) => x.offer.id}
            renderItem={({ item }) => (
              <View style={styles.cell}>
                <OfferCard offer={item.offer} partner={item.partner} onPress={(o) => openOffer(o, 'stores_list')} />
              </View>
            )}
            ListHeaderComponent={header}
            ListHeaderComponentStyle={styles.listHeader}
            ListEmptyComponent={<EmptyState icon="pricetags-outline" title={t(hasOffers ? 'stores.emptyTitle' : 'stores.soonTitle')} message={t(hasOffers ? 'stores.emptyBody' : 'stores.soonBody')} actionLabel={hasOffers ? undefined : t('profile.shop')} onAction={hasOffers ? undefined : () => router.push('/cosmetics')} />}
            ListFooterComponent={<Text style={styles.disclaimer}>{t('stores.detail.disclaimer')}</Text>}
            contentContainerStyle={styles.list}
            onRefresh={() => void refetch()}
            refreshing={isRefetching}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  pad: { padding: spacing.lg, gap: spacing.lg },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl },
  listHeader: { paddingTop: spacing.lg, paddingBottom: spacing.md },
  headerStack: { gap: spacing.md },
  cell: { paddingBottom: spacing.md },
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
  title: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, textAlign: 'left' },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    backgroundColor: 'rgba(245,158,11,0.08)',
  },
  noticeText: { flex: 1, color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  count: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, textAlign: 'left' },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center', marginTop: spacing.lg },
});
