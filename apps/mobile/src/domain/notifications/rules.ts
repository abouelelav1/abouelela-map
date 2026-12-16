export type NotificationKind =
  | 'verification_approved'
  | 'verification_rejected'
  | 'payment_approved'
  | 'payment_rejected'
  | 'tournament_bracket_ready'
  | 'match_resolved'
  | 'support_reply'
  | 'announcement';

export interface NotificationLocalized {
  ar: string;
  en: string;
}

export interface InAppNotificationItem {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: NotificationLocalized;
  body: NotificationLocalized;
  route: string | null;
  readAt: string | null;
  pushSentAt: string | null;
  createdAt: string;
}

export const EXPO_TOKEN_REGEX = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/;
const SAFE_ROUTE_REGEX =
  /^\/(tournaments|teams|lfg|missions|support|account|hero|items|builds|draft|counters|stores)(\/[a-zA-Z0-9_-]+)?$/;

export function isValidExpoPushToken(raw: string): boolean {
  return EXPO_TOKEN_REGEX.test(raw.trim());
}

/** Rejects external URLs or malformed routes so notification taps never escape app routes. */
export function sanitizeNotificationRoute(route: string | null | undefined): string | null {
  if (!route) return null;
  const trimmed = route.trim();
  return SAFE_ROUTE_REGEX.test(trimmed) ? trimmed : null;
}

export function countUnreadNotifications(items: readonly Pick<InAppNotificationItem, 'readAt'>[]): number {
  return items.reduce((acc, item) => acc + (item.readAt ? 0 : 1), 0);
}
