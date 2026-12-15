import type { ImageSource } from 'expo-image';

/**
 * Bundled brand artwork (ABOUELELA MAP originals, not Moonton assets).
 *
 * The full-resolution masters live in `assets/images/*.jpg`; the app bundles the
 * app-sized derivatives in `assets/images/app/` (1440px banners, ~100 KB each).
 * Banner art is composed on the left with empty obsidian space on the right, which is
 * where Arabic (RTL) text starts; `BrandBanner` mirrors it for English (LTR).
 */
export const brandImages = {
  homeSpotlight: require('../../assets/images/app/home-spotlight-banner.jpg') as ImageSource,
  cosmeticsStore: require('../../assets/images/app/cosmetics-store-banner.jpg') as ImageSource,
  logo: require('../../assets/images/app/splash-icon.png') as ImageSource,
} as const;

export type BrandImage = keyof typeof brandImages;
