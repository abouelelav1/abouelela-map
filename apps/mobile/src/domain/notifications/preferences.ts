/** Notification preferences (migration 024). Account notices and gifts are always delivered. */
export const PREFERENCE_CATEGORIES = ['tournaments', 'social', 'support', 'announcements'] as const;
export type PreferenceCategory = (typeof PREFERENCE_CATEGORIES)[number];

export interface NotificationPrefs {
  tournaments: boolean;
  social: boolean;
  support: boolean;
  announcements: boolean;
  /** Both null = no quiet hours. Hours 0–23 in the player's time zone; may wrap midnight. */
  quietStart: number | null;
  quietEnd: number | null;
  timeZone: string;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  tournaments: true,
  social: true,
  support: true,
  announcements: true,
  quietStart: null,
  quietEnd: null,
  timeZone: 'Africa/Cairo',
};

const hour = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 23 ? v : null);

export function parsePrefs(row: Record<string, unknown> | null | undefined): NotificationPrefs {
  if (!row) return DEFAULT_PREFS;
  const qs = hour(row.quiet_start);
  const qe = hour(row.quiet_end);
  return {
    tournaments: row.tournaments !== false,
    social: row.social !== false,
    support: row.support !== false,
    announcements: row.announcements !== false,
    quietStart: qs !== null && qe !== null ? qs : null,
    quietEnd: qs !== null && qe !== null ? qe : null,
    timeZone: typeof row.time_zone === 'string' && row.time_zone ? row.time_zone : 'Africa/Cairo',
  };
}

export function prefsRow(userId: string, p: NotificationPrefs) {
  const quiet = p.quietStart !== null && p.quietEnd !== null;
  return {
    user_id: userId,
    tournaments: p.tournaments,
    social: p.social,
    support: p.support,
    announcements: p.announcements,
    quiet_start: quiet ? p.quietStart : null,
    quiet_end: quiet ? p.quietEnd : null,
    time_zone: p.timeZone,
  };
}

export function categoryForKind(kind: string): PreferenceCategory | 'account' {
  if (kind === 'tournament_bracket_ready' || kind === 'match_resolved' || kind === 'tournament_reminder') return 'tournaments';
  if (kind === 'support_reply') return 'support';
  if (kind === 'announcement') return 'announcements';
  if (kind === 'follow') return 'social';
  return 'account';
}

/** Same rule as the server's push_allowed(): start inclusive, end exclusive, wraps midnight. */
export function isQuietHour(start: number | null, end: number | null, h: number): boolean {
  if (start === null || end === null || start === end) return false;
  return start < end ? h >= start && h < end : h >= start || h < end;
}

export const nextHour = (h: number, step: 1 | -1) => (h + step + 24) % 24;

export function formatHour(h: number, locale: 'ar' | 'en'): string {
  const suffix = h < 12 ? (locale === 'ar' ? 'ص' : 'AM') : locale === 'ar' ? 'م' : 'PM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${suffix}`;
}
