import type { HeroRole } from '@abouelela/shared';

/** Field-level error codes (translated by the UI under `account.errors.*`). */
export type FieldError =
  | 'email_invalid'
  | 'password_short'
  | 'password_weak'
  | 'passwords_mismatch'
  | 'name_short'
  | 'name_long'
  | 'mlbb_id_invalid'
  | 'server_id_invalid'
  | 'ids_together'
  | 'ign_long'
  | 'country_invalid'
  | 'too_many_roles'
  | 'too_many_heroes';

export const PASSWORD_MIN = 8;
export const NAME_MIN = 2;
export const NAME_MAX = 32;
export const IGN_MAX = 32;
export const MAX_FAVORITE_ROLES = 3;
export const MAX_FAVORITE_HEROES = 10;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Arabic-Indic and Persian digits → ASCII (players often type their MLBB ID with an Arabic keyboard). */
export function toAsciiDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, '');
}

export function validateEmail(email: string): FieldError | null {
  return EMAIL.test(normalizeEmail(email)) ? null : 'email_invalid';
}

export function validatePassword(password: string): FieldError | null {
  if (password.length < PASSWORD_MIN) return 'password_short';
  if (!/[A-Za-z؀-ۿ]/.test(password) || !/[0-9٠-٩]/.test(password)) return 'password_weak';
  return null;
}

export function validateDisplayName(name: string): FieldError | null {
  const trimmed = name.trim();
  if (trimmed.length < NAME_MIN) return 'name_short';
  if (trimmed.length > NAME_MAX) return 'name_long';
  return null;
}

export interface LoginForm {
  email: string;
  password: string;
}
export interface RegisterForm extends LoginForm {
  displayName: string;
  confirmPassword: string;
}

export type FormErrors<T> = Partial<Record<keyof T, FieldError>>;

export function validateLogin(form: LoginForm): FormErrors<LoginForm> {
  const errors: FormErrors<LoginForm> = {};
  const email = validateEmail(form.email);
  if (email) errors.email = email;
  if (!form.password) errors.password = 'password_short';
  return errors;
}

export function validateRegister(form: RegisterForm): FormErrors<RegisterForm> {
  const errors: FormErrors<RegisterForm> = {};
  const name = validateDisplayName(form.displayName);
  if (name) errors.displayName = name;
  const email = validateEmail(form.email);
  if (email) errors.email = email;
  const password = validatePassword(form.password);
  if (password) errors.password = password;
  if (form.confirmPassword !== form.password) errors.confirmPassword = 'passwords_mismatch';
  return errors;
}

// ---------------------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------------------

/** Egypt first, then the Arab world, then the biggest MLBB regions. ISO 3166-1 alpha-2. */
export const COUNTRIES = [
  'EG', 'SA', 'AE', 'KW', 'QA', 'BH', 'OM', 'JO', 'LB', 'IQ', 'SY', 'PS', 'YE', 'LY', 'TN', 'DZ', 'MA', 'SD',
  'TR', 'ID', 'PH', 'MY', 'SG', 'US', 'GB', 'DE', 'FR',
] as const;
export type CountryCode = (typeof COUNTRIES)[number];

export const COUNTRY_NAMES: Record<CountryCode, { en: string; ar: string; flag: string }> = {
  EG: { en: 'Egypt', ar: 'مصر', flag: '🇪🇬' },
  SA: { en: 'Saudi Arabia', ar: 'السعودية', flag: '🇸🇦' },
  AE: { en: 'UAE', ar: 'الإمارات', flag: '🇦🇪' },
  KW: { en: 'Kuwait', ar: 'الكويت', flag: '🇰🇼' },
  QA: { en: 'Qatar', ar: 'قطر', flag: '🇶🇦' },
  BH: { en: 'Bahrain', ar: 'البحرين', flag: '🇧🇭' },
  OM: { en: 'Oman', ar: 'عُمان', flag: '🇴🇲' },
  JO: { en: 'Jordan', ar: 'الأردن', flag: '🇯🇴' },
  LB: { en: 'Lebanon', ar: 'لبنان', flag: '🇱🇧' },
  IQ: { en: 'Iraq', ar: 'العراق', flag: '🇮🇶' },
  SY: { en: 'Syria', ar: 'سوريا', flag: '🇸🇾' },
  PS: { en: 'Palestine', ar: 'فلسطين', flag: '🇵🇸' },
  YE: { en: 'Yemen', ar: 'اليمن', flag: '🇾🇪' },
  LY: { en: 'Libya', ar: 'ليبيا', flag: '🇱🇾' },
  TN: { en: 'Tunisia', ar: 'تونس', flag: '🇹🇳' },
  DZ: { en: 'Algeria', ar: 'الجزائر', flag: '🇩🇿' },
  MA: { en: 'Morocco', ar: 'المغرب', flag: '🇲🇦' },
  SD: { en: 'Sudan', ar: 'السودان', flag: '🇸🇩' },
  TR: { en: 'Türkiye', ar: 'تركيا', flag: '🇹🇷' },
  ID: { en: 'Indonesia', ar: 'إندونيسيا', flag: '🇮🇩' },
  PH: { en: 'Philippines', ar: 'الفلبين', flag: '🇵🇭' },
  MY: { en: 'Malaysia', ar: 'ماليزيا', flag: '🇲🇾' },
  SG: { en: 'Singapore', ar: 'سنغافورة', flag: '🇸🇬' },
  US: { en: 'United States', ar: 'أمريكا', flag: '🇺🇸' },
  GB: { en: 'United Kingdom', ar: 'بريطانيا', flag: '🇬🇧' },
  DE: { en: 'Germany', ar: 'ألمانيا', flag: '🇩🇪' },
  FR: { en: 'France', ar: 'فرنسا', flag: '🇫🇷' },
};

export const isCountryCode = (v: string): v is CountryCode => (COUNTRIES as readonly string[]).includes(v);

export interface ProfileForm {
  displayName: string;
  countryCode: string;
  favoriteRoles: HeroRole[];
  favoriteHeroIds: string[];
  mlbbUserId: string;
  serverId: string;
  inGameName: string;
}

/** Mirrors the database checks (profiles + game_accounts) so errors show before the network call. */
export function validateProfile(form: ProfileForm): FormErrors<ProfileForm> {
  const errors: FormErrors<ProfileForm> = {};
  const name = validateDisplayName(form.displayName);
  if (name) errors.displayName = name;
  if (!isCountryCode(form.countryCode)) errors.countryCode = 'country_invalid';
  if (form.favoriteRoles.length > MAX_FAVORITE_ROLES) errors.favoriteRoles = 'too_many_roles';
  if (form.favoriteHeroIds.length > MAX_FAVORITE_HEROES) errors.favoriteHeroIds = 'too_many_heroes';
  const id = toAsciiDigits(form.mlbbUserId);
  const server = toAsciiDigits(form.serverId);
  if (id || server) {
    if (!id) errors.mlbbUserId = 'ids_together';
    else if (!/^[0-9]{5,12}$/.test(id)) errors.mlbbUserId = 'mlbb_id_invalid';
    if (!server) errors.serverId = 'ids_together';
    else if (!/^[0-9]{3,6}$/.test(server)) errors.serverId = 'server_id_invalid';
  }
  if (form.inGameName.trim().length > IGN_MAX) errors.inGameName = 'ign_long';
  return errors;
}

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;
