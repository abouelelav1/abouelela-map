import type { CosmeticItem, CosmeticPreviewConfig, CosmeticRarity } from '@abouelela/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart3, Crown, Shield, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Polygon, Stop } from 'react-native-svg';

import { localAsset } from '@/assets';
import { PackSprite } from '@/components/avatar/PackSprite';
import { AnimatedCover } from '@/components/avatar/AnimatedCover';
import { Text } from '@/components/ui/AppText';
import { RARITY_COLORS, cosmeticName } from '@/domain/cosmetics/catalog';
import { packArt } from '@/domain/cosmetics/pack';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const BADGE_ICONS: Record<string, LucideIcon> = { chart: BarChart3, shield: Shield, crown: Crown };

/**
 * Full-bleed profile theme. A bundled `assets/images/themes/<slug>` image is used when present
 * (under a light obsidian scrim so text stays legible); otherwise gradient stops + soft glow orbs.
 */
export function ThemeBackdrop({ config, style, slug }: { config?: CosmeticPreviewConfig | null; style?: StyleProp<ViewStyle>; slug?: string | null }) {
  const stops = (config?.stops ?? ['#16102B', '#14151A', '#0C0D11']) as [string, string, ...string[]];
  const glow = config?.glow ?? colors.primary;
  const image = localAsset('theme', slug);
  if (image !== null) {
    return (
      <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
        <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
        <View style={[StyleSheet.absoluteFill, styles.themeScrim]} />
      </View>
    );
  }
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <LinearGradient colors={stops} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.orb, { backgroundColor: `${glow}33`, top: -80, end: -60 }]} />
      <View style={[styles.orb, styles.orbSmall, { backgroundColor: `${glow}1F`, bottom: -50, start: -40 }]} />
    </View>
  );
}

/**
 * Profile banner strip. A bundled `assets/images/profile-banners/<slug>` image when present;
 * otherwise gradient + star field / laurel ornament drawn in SVG.
 */
export function BannerArt({ config, height, slug }: { config?: CosmeticPreviewConfig | null; height: number; slug?: string | null }) {
  const image = localAsset('profileBanner', slug);
  if (image !== null) {
    return (
      <View style={[StyleSheet.absoluteFill, { height }]} pointerEvents="none">
        <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      </View>
    );
  }
  if (config?.particles) return <AnimatedCover config={config} />;
  return <DrawnBanner config={config} height={height} />;
}

function DrawnBanner({ config, height }: { config?: CosmeticPreviewConfig | null; height: number }) {
  const uid = useId().replace(/:/g, '');
  const stops = config?.stops ?? ['#1E1B4B', '#12101E'];
  const glow = config?.glow ?? '#C4B5FD';
  const stars = Array.from({ length: 22 }, (_, i) => ({ x: (i * 53) % 100, y: (i * 37) % 100, r: i % 5 === 0 ? 1.6 : 0.9 }));
  return (
    <View style={[StyleSheet.absoluteFill, { height }]} pointerEvents="none">
      <Svg width="100%" height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <SvgGradient id={`b${uid}`} x1="0" y1="0" x2="1" y2="1">
            {stops.map((s, i) => (
              <Stop key={`${s}${i}`} offset={i / Math.max(1, stops.length - 1)} stopColor={s} />
            ))}
          </SvgGradient>
        </Defs>
        <Path d="M0 0 H100 V100 H0 Z" fill={`url(#b${uid})`} />
        {stars.map((s, i) => (
          <Circle key={i} cx={s.x} cy={s.y} r={s.r * 0.6} fill={glow} opacity={0.75} />
        ))}
        {config?.ornament === 'laurel' ? (
          <Path d="M0 85 Q50 55 100 85 L100 100 L0 100 Z" fill={glow} opacity={0.12} />
        ) : (
          <Path d="M0 70 L35 40 L60 62 L100 30 L100 100 L0 100 Z" fill="#000000" opacity={0.25} />
        )}
      </Svg>
    </View>
  );
}

/** Equipped title plate under the player name. */
export function TitlePlate({ item }: { item: CosmeticItem }) {
  const { locale } = useLocale();
  const color = item.previewConfig.textColor ?? colors.goldHighlight;
  const glow = item.previewConfig.glow ?? color;
  return (
    <View style={[styles.title, { borderColor: `${glow}88`, backgroundColor: `${glow}1A` }]}>
      <Sparkles size={12} color={color} />
      <Text style={[styles.titleText, { color, textShadowColor: glow }]} numberOfLines={1}>
        {cosmeticName(item, locale)}
      </Text>
    </View>
  );
}

/** Badge cosmetic: bundled `assets/images/badges/<slug>` PNG, or a hexagonal badge with an icon. */
export function CosmeticBadge({ item, size = 34 }: { item: CosmeticItem; size?: number }) {
  const image = localAsset('badge', item.slug);
  if (image !== null) {
    return <Image source={image} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
  }
  if (packArt(item.previewConfig.art)) return <PackSprite art={item.previewConfig.art!} width={size} height={size} />;
  return <DrawnBadge item={item} size={size} />;
}

function DrawnBadge({ item, size }: { item: CosmeticItem; size: number }) {
  const uid = useId().replace(/:/g, '');
  const stops = item.previewConfig.stops ?? RARITY_COLORS[item.rarity].stops;
  const Icon = BADGE_ICONS[item.previewConfig.icon ?? ''] ?? Sparkles;
  const s = size;
  const hex = [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return `${s / 2 + Math.cos(a) * (s / 2 - 1)},${s / 2 + Math.sin(a) * (s / 2 - 1)}`;
    })
    .join(' ');
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={s} height={s} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={`h${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={stops[0]} />
            <Stop offset="1" stopColor={stops[1] ?? stops[0]} />
          </SvgGradient>
        </Defs>
        <Polygon points={hex} fill={`url(#h${uid})`} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1} />
      </Svg>
      <Icon size={s * 0.46} color="#FFFFFF" strokeWidth={2.4} />
    </View>
  );
}

export function RarityTag({ rarity }: { rarity: CosmeticRarity }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const palette = RARITY_COLORS[rarity];
  return (
    <LinearGradient colors={palette.stops} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.rarity}>
      <Text numeric={locale === 'en'} style={[styles.rarityText, locale === 'ar' && styles.rarityTextAr]}>
        {t(`cosmetics.rarity.${rarity}`)}
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute', width: 220, height: 220, borderRadius: 110 },
  orbSmall: { width: 160, height: 160, borderRadius: 80 },
  themeScrim: { backgroundColor: 'rgba(9,9,15,0.45)' },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  titleText: { fontSize: fontSize.xs, fontWeight: fontWeight.bold, textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 } },
  rarity: { borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1, alignSelf: 'flex-start' },
  rarityTextAr: { letterSpacing: 0, fontSize: 10, lineHeight: 16 },
  rarityText: { color: '#FFFFFF', fontSize: 11, fontWeight: fontWeight.bold, letterSpacing: 0.6, textTransform: 'uppercase' },
});
