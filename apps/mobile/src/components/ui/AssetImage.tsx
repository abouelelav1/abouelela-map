import { Image, type ImageContentPosition } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ImageIcon, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { resolveAsset, type AssetSlot } from '@/assets';
import { colors } from '@/theme';

interface AssetImageProps {
  slot: AssetSlot;
  /** Entity id (hero id, item id, cosmetic slug, partner id…). */
  id: string | null | undefined;
  /** Optional remote https URL used when no bundled file exists. */
  uri?: string | null;
  /** Shown while nothing is available (or the image fails). Defaults to `DarkFallback`. */
  fallback?: ReactNode;
  /** Icon for the default fallback. */
  fallbackIcon?: LucideIcon;
  /** Render nothing at all when there is no image (for overlay layers such as border PNGs). */
  hideWhenMissing?: boolean;
  contentFit?: 'cover' | 'contain';
  contentPosition?: ImageContentPosition;
  style?: StyleProp<ViewStyle>;
  /** Decorative by default; pass a label when the image carries meaning on its own. */
  accessibilityLabel?: string;
}

/**
 * Image for a drop-in asset slot. Bundled files appear instantly; remote images cross-fade in over
 * the fallback; a missing or broken image leaves the dark fallback in place, so the layout never
 * shows an empty hole.
 */
export function AssetImage({
  slot,
  id,
  uri,
  fallback,
  fallbackIcon,
  hideWhenMissing = false,
  contentFit = 'cover',
  contentPosition = 'center',
  style,
  accessibilityLabel,
}: AssetImageProps) {
  const resolved = resolveAsset(slot, id, uri);
  const [failed, setFailed] = useState(false);
  // A new source gets a fresh chance to load.
  useEffect(() => {
    setFailed(false);
  }, [slot, id, uri]);

  const showImage = resolved !== null && !failed;
  if (!showImage && hideWhenMissing) return null;
  // Local files decode synchronously from the bundle; only remote images need the fallback underneath.
  const showFallback = !showImage || resolved.origin === 'remote';

  return (
    <View style={[styles.root, style]} pointerEvents="none">
      {showFallback ? (fallback ?? <DarkFallback icon={fallbackIcon} />) : null}
      {showImage ? (
        <Image
          source={resolved.source}
          style={StyleSheet.absoluteFill}
          contentFit={contentFit}
          contentPosition={contentPosition}
          transition={resolved.origin === 'remote' ? 200 : 0}
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
          accessible={Boolean(accessibilityLabel)}
          accessibilityLabel={accessibilityLabel}
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </View>
  );
}

/**
 * Temporary placeholder for any slot without an image: obsidian gradient, a soft purple core glow
 * and a faint icon. Fills its parent.
 */
export function DarkFallback({ icon: Icon = ImageIcon, iconScale = 0.34 }: { icon?: LucideIcon; iconScale?: number }) {
  const [size, setSize] = useState(0);
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setSize(Math.min(e.nativeEvent.layout.width, e.nativeEvent.layout.height))}>
      <LinearGradient colors={['#141222', '#0D0B18', colors.background]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.center}>
        <View style={[styles.glow, { width: size * 0.7, height: size * 0.7, borderRadius: size * 0.35 }]} />
        {size > 0 ? <Icon size={Math.max(12, size * iconScale)} color="#A78BFA" strokeWidth={1.6} opacity={0.55} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Centres a custom fallback (icon, monogram) when no image is shown.
  root: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', backgroundColor: 'rgba(124,58,237,0.14)' },
});
