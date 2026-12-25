import type { CosmeticItem } from '@abouelela/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Coins, Lock, UserRound } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GearSprite } from '@/components/avatar/GearSprite';
import { Nameplate } from '@/components/avatar/Nameplate';
import { StyledName } from '@/components/avatar/StyledName';
import { AvatarFrame } from '@/components/cosmetics/AvatarFrame';
import { BannerArt, CosmeticBadge, RarityTag, ThemeBackdrop, TitlePlate } from '@/components/cosmetics/CosmeticVisuals';
import { Text } from '@/components/ui/AppText';
import { RARITY_COLORS, cosmeticName } from '@/domain/cosmetics/catalog';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Small type-specific preview of a cosmetic, used in shop tiles. */
export function CosmeticThumb({ item }: { item: CosmeticItem }) {
  const { t } = useTranslation();
  switch (item.type) {
    case 'avatar_border':
      return (
        <AvatarFrame size={64} config={item.previewConfig} slug={item.slug} rarity={item.rarity} intensity="compact">
          <UserRound size={30} color={colors.textSecondary} />
        </AvatarFrame>
      );
    case 'profile_theme':
      return (
        <View style={styles.swatch}>
          <ThemeBackdrop config={item.previewConfig} slug={item.slug} />
        </View>
      );
    case 'banner':
      return (
        <View style={[styles.swatch, styles.bannerSwatch]}>
          <BannerArt config={item.previewConfig} slug={item.slug} height={52} />
        </View>
      );
    case 'title':
      return (
        <View style={styles.center}>
          <TitlePlate item={item} />
        </View>
      );
    case 'badge':
      return <CosmeticBadge item={item} size={56} />;
    case 'name_style':
      return <StyledName name={t('cosmetics.nameSample')} item={item} />;
    case 'nameplate':
      return (
        <Nameplate item={item} width={124}>
          <Text style={styles.sample}>{t('cosmetics.nameSample')}</Text>
        </Nameplate>
      );
    default:
      return <GearSprite item={item} size={80} />;
  }
}

interface CosmeticTileProps {
  item: CosmeticItem;
  owned: boolean;
  equipped: boolean;
  previewing: boolean;
  onPress: (item: CosmeticItem) => void;
}

export const CosmeticTile = memo(function CosmeticTile({ item, owned, equipped, previewing, onPress }: CosmeticTileProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const rarity = RARITY_COLORS[item.rarity];
  const status = equipped ? t('cosmetics.equipped') : owned ? t('cosmetics.owned') : null;
  return (
    <Pressable
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityState={{ selected: previewing }}
      accessibilityLabel={`${cosmeticName(item, locale)}, ${t(`cosmetics.rarity.${item.rarity}`)}${status ? `, ${status}` : ''}`}
      style={({ pressed }) => [styles.tile, { borderColor: previewing ? colors.goldHighlight : `${rarity.stops[0]}66` }, pressed && styles.pressed]}
    >
      <LinearGradient colors={[`${rarity.stops[1]}88`, '#14151A', '#0C0D11']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.topRow}>
        <RarityTag rarity={item.rarity} />
        {previewing ? (
          <View style={styles.previewTag}>
            <Text style={styles.previewText}>{t('cosmetics.tryingOn')}</Text>
          </View>
        ) : equipped ? (
          <Check size={16} color={colors.success} />
        ) : owned ? (
          <Check size={16} color={colors.textSecondary} />
        ) : null}
      </View>
      <View style={[styles.thumb, item.type === 'skin' && styles.skin]}>
        {item.type === 'skin' ? <GearSprite item={item} size={138} /> : <CosmeticThumb item={item} />}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {cosmeticName(item, locale)}
      </Text>
      <View style={styles.priceRow}>
        {status ? (
          <Text style={[styles.status, equipped && { color: colors.success }]}>{status}</Text>
        ) : item.priceCoins !== null ? (
          <>
            <Coins size={13} color={colors.goldHighlight} />
            <Text numeric style={styles.price}>
              {item.priceCoins.toLocaleString('en-US')}
            </Text>
          </>
        ) : item.priceEgp !== null ? (
          <Text numeric style={styles.price}>
            {t('cosmetics.buyEgp', { price: item.priceEgp })}
          </Text>
        ) : (
          <>
            <Lock size={12} color={colors.textSecondary} />
            <Text style={styles.status}>{item.unlock ? `${t(`cosmetics.unlock.${item.unlock.kind}`)} ${item.unlock.value}` : t('cosmetics.notForSale')}</Text>
          </>
        )}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  tile: { borderRadius: radius.lg, borderWidth: 1.5, padding: spacing.sm, gap: spacing.xs, overflow: 'hidden', minHeight: 176 },
  pressed: { opacity: 0.88 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  thumb: { height: 92, alignItems: 'center', justifyContent: 'center' },
  skin: { height: 140 },
  center: { alignItems: 'center' },
  sample: { color: colors.text, fontSize: 11, fontWeight: fontWeight.bold },
  swatch: { width: 96, height: 72, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  bannerSwatch: { width: 120, height: 52 },
  name: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  price: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  status: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  previewTag: { backgroundColor: colors.goldHighlight, borderRadius: radius.sm, paddingHorizontal: 5, paddingVertical: 1 },
  previewText: { color: colors.background, fontSize: 10, fontWeight: fontWeight.black, textAlign: 'center' },
});
