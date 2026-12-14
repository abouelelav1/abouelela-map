import type { TFunction } from 'i18next';

import type { DiscountBadge } from '@/domain/partners/offers';

/** Localized discount ribbon text. */
export function discountLabel(badge: DiscountBadge, t: TFunction): string {
  switch (badge.kind) {
    case 'percent':
      return t('stores.percentOff', { value: badge.value });
    case 'fixed':
      return t('stores.egpOff', { value: badge.value });
    case 'bundle':
      return badge.percentOff ? t('stores.bundleOff', { value: badge.percentOff }) : t('stores.bundle');
    case 'gift':
      return t('stores.gift');
  }
}

/** "Ends in N days" / "Ends today" / "No end date". */
export function expiryLabel(days: number | null, t: TFunction): string {
  if (days === null) return t('stores.noExpiry');
  if (days <= 0) return t('stores.endsToday');
  return t('stores.endsIn', { count: days });
}

/** Egyptian governorates (and their common English spellings) with Arabic names. */
const GOVERNORATES_AR: Record<string, string> = {
  Cairo: 'القاهرة',
  Giza: 'الجيزة',
  Alexandria: 'الإسكندرية',
  Qalyubia: 'القليوبية',
  Sharqia: 'الشرقية',
  Dakahlia: 'الدقهلية',
  Gharbia: 'الغربية',
  Monufia: 'المنوفية',
  Beheira: 'البحيرة',
  'Kafr El Sheikh': 'كفر الشيخ',
  Damietta: 'دمياط',
  'Port Said': 'بورسعيد',
  Ismailia: 'الإسماعيلية',
  Suez: 'السويس',
  Faiyum: 'الفيوم',
  'Beni Suef': 'بني سويف',
  Minya: 'المنيا',
  Asyut: 'أسيوط',
  Sohag: 'سوهاج',
  Qena: 'قنا',
  Luxor: 'الأقصر',
  Aswan: 'أسوان',
  'Red Sea': 'البحر الأحمر',
  Matrouh: 'مطروح',
  'New Valley': 'الوادي الجديد',
  'North Sinai': 'شمال سيناء',
  'South Sinai': 'جنوب سيناء',
};

export const governorateLabel = (governorate: string, locale: 'ar' | 'en') =>
  locale === 'ar' ? (GOVERNORATES_AR[governorate] ?? governorate) : governorate;
