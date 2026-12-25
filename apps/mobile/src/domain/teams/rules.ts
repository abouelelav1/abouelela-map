export type TeamMemberRole = 'captain' | 'member' | 'substitute';

export interface TeamSummary {
  id: string;
  name: string;
  tag: string;
  captainId: string;
  description: string | null;
  maxMembers: number;
  memberCount: number;
  myRole: TeamMemberRole;
}

export interface TeamMemberInfo {
  userId: string;
  displayName: string;
  memberRole: TeamMemberRole;
  gameRole: string | null;
  joinedAt: string;
  isVerified: boolean;
}

export interface TeamDetail {
  id: string;
  name: string;
  tag: string;
  captainId: string;
  description: string | null;
  maxMembers: number;
  inviteCode: string | null;
  members: TeamMemberInfo[];
}

export type TeamFormError = 'bad_name' | 'bad_tag' | 'bad_description' | 'bad_invite_code';

export type TeamActionError =
  | 'posting_muted'
  | 'posting_limit'
  | 'offline'
  | 'signed_out'
  | 'verification_required'
  | 'captain_limit'
  | 'name_or_tag_taken'
  | 'invalid_invite'
  | 'already_member'
  | 'team_full'
  | 'roster_locked'
  | 'captain_must_transfer'
  | 'not_allowed'
  | 'unknown';

export const TEAM_NAME_MIN = 3;
export const TEAM_NAME_MAX = 32;
export const TEAM_DESC_MAX = 280;
export const TEAM_TAG_REGEX = /^[A-Z0-9]{2,5}$/;
export const INVITE_CODE_REGEX = /^[A-Z0-9]{10}$/;

export function validateCreateTeamInput(input: {
  name: string;
  tag: string;
  description?: string;
}):
  | { ok: true; value: { name: string; tag: string; description: string | null } }
  | { ok: false; error: TeamFormError } {
  const name = input.name.trim();
  const tag = input.tag.trim().toUpperCase();
  const desc = (input.description ?? '').trim();

  if (name.length < TEAM_NAME_MIN || name.length > TEAM_NAME_MAX) {
    return { ok: false, error: 'bad_name' };
  }
  if (!TEAM_TAG_REGEX.test(tag)) {
    return { ok: false, error: 'bad_tag' };
  }
  if (desc.length > TEAM_DESC_MAX) {
    return { ok: false, error: 'bad_description' };
  }

  return { ok: true, value: { name, tag, description: desc || null } };
}

export function normalizeInviteCode(
  raw: string,
): { ok: true; code: string } | { ok: false; error: 'bad_invite_code' } {
  const code = raw.replace(/[\s-]+/g, '').toUpperCase();
  if (!INVITE_CODE_REGEX.test(code)) return { ok: false, error: 'bad_invite_code' };
  return { ok: true, code };
}

export function countVerifiedMainPlayers(members: readonly Pick<TeamMemberInfo, 'memberRole' | 'isVerified'>[]): number {
  return members.filter((m) => m.memberRole !== 'substitute' && m.isVerified).length;
}

export function mapTeamError(error: { message?: string | null; code?: string | null } | null | undefined): TeamActionError {
  const msg = (error?.message ?? '').toLowerCase();
  if (!msg) return 'unknown';
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('offline')) return 'offline';
  if (msg.includes('sign in required')) return 'signed_out';
  if (msg.includes('posting muted')) return 'posting_muted';
  if (msg.includes('daily posting limit')) return 'posting_limit';
  if (msg.includes('active seasonal verification required')) return 'verification_required';
  if (msg.includes('captain team limit')) return 'captain_limit';
  if (msg.includes('invalid invite code')) return 'invalid_invite';
  if (msg.includes('already a member')) return 'already_member';
  if (msg.includes('team is full')) return 'team_full';
  if (msg.includes('roster is locked') || msg.includes('registered in an active tournament')) return 'roster_locked';
  if (msg.includes('transfer captaincy')) return 'captain_must_transfer';
  if (msg.includes('only the team captain')) return 'not_allowed';
  if (msg.includes('duplicate key') || error?.code === '23505') return 'name_or_tag_taken';
  return 'unknown';
}
