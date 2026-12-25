import { appRoute } from '../navigation/appRoute';

export type NotificationKind =
  | 'verification_approved'
  | 'verification_rejected'
  | 'payment_approved'
  | 'payment_rejected'
  | 'tournament_bracket_ready'
  | 'match_resolved'
  | 'support_reply'
  | 'announcement'
  | 'gift'
  | 'account_notice'
  | 'tournament_reminder';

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
  /^\/(tournaments|teams|lfg|missions|support|account|hero|items|builds|draft|counters|stores|player|leaderboard|achievements|notifications|cosmetics)(\/[a-zA-Z0-9_-]+)?$/;

export function isValidExpoPushToken(raw: string): boolean {
  return EXPO_TOKEN_REGEX.test(raw.trim());
}

/** Rejects external URLs or malformed routes so notification taps never escape app routes. */
export function sanitizeNotificationRoute(route: string | null | undefined): string | null {
  if (!route) return null;
  const trimmed = route.trim();
  return SAFE_ROUTE_REGEX.test(trimmed) ? appRoute(trimmed) : null;
}

/** Where a notification leads: its own screen, or for a gift without one the profile, where the Coins and items are. */
export function notificationRoute(kind: unknown, route: string | null | undefined): string | null {
  return sanitizeNotificationRoute(route) ?? (kind === 'gift' ? '/profile' : null);
}

export function countUnreadNotifications(items: readonly Pick<InAppNotificationItem, 'readAt'>[]): number {
  return items.reduce((acc, item) => acc + (item.readAt ? 0 : 1), 0);
}

/** Reads the in-app route from a push payload (`data.route`), never trusting it blindly. */
export function routeFromPushData(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const { kind, route } = data as Record<string, unknown>;
  return notificationRoute(kind, typeof route === 'string' ? route : null);
}

/** Register a push token only on a real device, for a signed-in player, once per account. */
export function shouldRegisterPush(input: { isDevice: boolean; userId: string | null; registeredFor: string | null }): boolean {
  return input.isDevice && input.userId !== null && input.registeredFor !== input.userId;
}
