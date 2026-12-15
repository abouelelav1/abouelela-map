import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { brandImages, type BrandImage } from '@/lib/brandImages';
import { isRTL } from '@/lib/rtl';
import { colors } from '@/theme';

interface BrandBannerProps {
  image: BrandImage;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Padding/gap etc. for the content layer above the artwork. */
  contentStyle?: StyleProp<ViewStyle>;
  /** How far the reading-side scrim reaches (0–1 of the width). Default 0.62. */
  scrimReach?: number;
}

/**
 * Full-bleed brand artwork with obsidian scrims so text on the reading side stays legible.
 *
 * The artwork keeps its subject on the trailing edge in both directions: it is shown as-is in
 * RTL (subject on the left) and mirrored in LTR (subject on the right). The obsidian background
 * colour sits behind the image, so the layout already looks finished while the image decodes.
 */
export function BrandBanner({ image, children, style, contentStyle, scrimReach = 0.62 }: BrandBannerProps) {
  const rtl = isRTL();
  const from = rtl ? 1 : 0;
  const to = rtl ? 0 : 1;

  return (
    <View style={[styles.root, style]}>
      <Image
        source={brandImages[image]}
        contentFit="cover"
        contentPosition="left"
        transition={180}
        cachePolicy="memory-disk"
        style={[StyleSheet.absoluteFill, !rtl && styles.mirror]}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(9,9,15,0.94)', 'rgba(9,9,15,0.72)', 'rgba(9,9,15,0)']}
        locations={[0, scrimReach * 0.55, scrimReach]}
        start={{ x: from, y: 0 }}
        end={{ x: to, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(9,9,15,0)', 'rgba(9,9,15,0.7)']}
        locations={[0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', backgroundColor: colors.background },
  mirror: { transform: [{ scaleX: -1 }] },
});
