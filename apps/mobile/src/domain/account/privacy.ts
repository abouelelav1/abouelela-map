/** Privacy settings and account deletion (migration 024). */
export const PROFILE_VISIBILITIES = ['public', 'followers', 'private'] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

export interface PrivacySettings {
  visibility: ProfileVisibility;
  hideActivity: boolean;
  showOnLeaderboard: boolean;
}

export const DEFAULT_PRIVACY: PrivacySettings = { visibility: 'public', hideActivity: false, showOnLeaderboard: true };

export function parsePrivacy(row: Record<string, unknown> | null | undefined): PrivacySettings {
  if (!row) return DEFAULT_PRIVACY;
  const v = row.profile_visibility;
  return {
    visibility: (PROFILE_VISIBILITIES as readonly unknown[]).includes(v) ? (v as ProfileVisibility) : 'public',
    hideActivity: row.hide_activity === true,
    showOnLeaderboard: row.show_on_leaderboard !== false,
  };
}

export function privacyRow(s: PrivacySettings) {
  return { profile_visibility: s.visibility, hide_activity: s.hideActivity, show_on_leaderboard: s.showOnLeaderboard };
}

/** What the player types to confirm deletion: DELETE (any case) or the Arabic word امسح. */
export function isDeleteConfirmation(input: string): boolean {
  const v = input.trim();
  return v.toUpperCase() === 'DELETE' || v === 'امسح';
}

export type DeleteAccountError = 'team_captain' | 'active_tournament' | 'admin_account' | 'confirm_required' | 'offline' | 'unknown';

export function deleteAccountError(error: unknown): DeleteAccountError {
  const e = (error ?? {}) as { hint?: unknown; message?: unknown };
  const hint = typeof e.hint === 'string' ? e.hint : '';
  if (hint === 'team_captain' || hint === 'active_tournament' || hint === 'admin_account' || hint === 'confirm_required') return hint;
  if (typeof e.message === 'string' && /fetch|network/i.test(e.message)) return 'offline';
  return 'unknown';
}
