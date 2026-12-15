import type { ImageSource } from 'expo-image';

/**
 * Bundled brand artwork (ABOUELELA MAP originals, not Moonton assets), used as-is from
 * `assets/images/` with their original JPG names. Banner art is composed on the left with empty
 * obsidian space on the right, where Arabic (RTL) text starts; `BrandBanner` mirrors it for LTR.
 */
export const brandImages = {
  homeSpotlight: require('../../assets/images/home-spotlight-banner.jpg') as ImageSource,
  cosmeticsStore: require('../../assets/images/cosmetics-store-banner.jpg') as ImageSource,
  logo: require('../../assets/images/app-icon.jpg') as ImageSource,
} as const;

export type BrandImage = keyof typeof brandImages;
