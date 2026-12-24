import {
  mapTeamError,
  type TeamActionError,
  type TeamDetail,
  type TeamMemberInfo,
  type TeamMemberRole,
  type TeamSummary,
} from '@/domain/teams/rules';
import { getSupabaseClient } from '@/lib/supabase';

export class TeamActionFailure extends Error {
  constructor(readonly code: TeamActionError) {
    super(code);
    this.name = 'TeamActionFailure';
  }
}

export async function fetchMyTeams(userId: string | null): Promise<TeamSummary[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const memRes = await supabase
    .from('team_members')
    .select('team_id,member_role')
    .eq('user_id', userId);

  if (memRes.error) throw new TeamActionFailure(mapTeamError(memRes.error));
  const memberships = (memRes.data ?? []) as { team_id: string; member_role: TeamMemberRole }[];
  if (!memberships.length) return [];

  const teamIds = memberships.map((m) => m.team_id);
  const roleByTeam = new Map(memberships.map((m) => [m.team_id, m.member_role]));

  const [teamsRes, allMembersRes] = await Promise.all([
    supabase
      .from('teams')
      .select('id,name,tag,captain_id,description,max_members')
      .in('id', teamIds)
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('team_members')
      .select('team_id')
      .in('team_id', teamIds),
  ]);

  if (teamsRes.error) throw new TeamActionFailure(mapTeamError(teamsRes.error));

  const counts = new Map<string, number>();
  for (const row of (allMembersRes.data ?? []) as { team_id: string }[]) {
    counts.set(row.team_id, (counts.get(row.team_id) ?? 0) + 1);
  }

  return ((teamsRes.data ?? []) as Record<string, unknown>[]).map((t) => {
    const id = String(t.id);
    return {
      id,
      name: String(t.name ?? ''),
      tag: String(t.tag ?? ''),
      captainId: String(t.captain_id ?? ''),
      description: t.description ? String(t.description) : null,
      maxMembers: Number(t.max_members ?? 7),
      memberCount: counts.get(id) ?? 1,
      myRole: roleByTeam.get(id) ?? 'member',
    };
  });
}

export async function fetchTeamDetail(teamId: string): Promise<TeamDetail | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const [teamRes, membersRes, inviteRes] = await Promise.all([
    supabase
      .from('teams')
      .select('id,name,tag,captain_id,description,max_members')
      .eq('id', teamId)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('team_members')
      .select('user_id,member_role,game_role,joined_at')
      .eq('team_id', teamId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('team_invite_codes')
      .select('code')
      .eq('team_id', teamId)
      .maybeSingle(),
  ]);

  if (teamRes.error) throw new TeamActionFailure(mapTeamError(teamRes.error));
  if (!teamRes.data) return null;
  if (membersRes.error) throw new TeamActionFailure(mapTeamError(membersRes.error));

  const rawMembers = (membersRes.data ?? []) as {
    user_id: string;
    member_role: TeamMemberRole;
    game_role: string | null;
    joined_at: string;
  }[];

  const userIds = rawMembers.map((m) => m.user_id);

  const [profilesRes, verifications] = await Promise.all([
    userIds.length
      ? supabase.from('profiles').select('id,display_name').in('id', userIds)
      : Promise.resolve({ data: [] }),
    Promise.all(
      userIds.map(async (uid) => {
        const { data } = await supabase.rpc('has_active_verification', { p_user_id: uid });
        return [uid, Boolean(data)] as const;
      }),
    ),
  ]);

  const nameMap = new Map(
    ((profilesRes.data ?? []) as { id: string; display_name: string | null }[]).map((p) => [
      p.id,
      p.display_name?.trim() || 'Player',
    ]),
  );
  const verifiedMap = new Map(verifications);

  const members: TeamMemberInfo[] = rawMembers
    .map((m) => ({
      userId: m.user_id,
      displayName: nameMap.get(m.user_id) ?? 'Player',
      memberRole: m.member_role,
      gameRole: m.game_role,
      joinedAt: m.joined_at,
      isVerified: verifiedMap.get(m.user_id) ?? false,
    }))
    .sort((a, b) => (a.memberRole === 'captain' ? -1 : b.memberRole === 'captain' ? 1 : 0));

  const t = teamRes.data as Record<string, unknown>;
  return {
    id: String(t.id),
    name: String(t.name ?? ''),
    tag: String(t.tag ?? ''),
    captainId: String(t.captain_id ?? ''),
    description: t.description ? String(t.description) : null,
    maxMembers: Number(t.max_members ?? 7),
    inviteCode: inviteRes.data?.code ? String(inviteRes.data.code) : null,
    members,
  };
}

export async function createTeam(input: { name: string; tag: string; description: string | null }): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TeamActionFailure('offline');

  const { data, error } = await supabase.rpc('create_team', {
    p_name: input.name,
    p_tag: input.tag,
    p_description: input.description,
  });
  if (error) throw new TeamActionFailure(mapTeamError(error));
  const row = data as { id?: string } | null;
  if (!row?.id) throw new TeamActionFailure('unknown');
  return String(row.id);
}

export async function joinTeamByCode(code: string): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TeamActionFailure('offline');

  const { data, error } = await supabase.rpc('join_team', { p_code: code });
  if (error) throw new TeamActionFailure(mapTeamError(error));
  const row = data as { team_id?: string } | null;
  if (!row?.team_id) throw new TeamActionFailure('unknown');
  return String(row.team_id);
}

export async function leaveTeam(teamId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TeamActionFailure('offline');
  const { error } = await supabase.rpc('leave_team', { p_team_id: teamId });
  if (error) throw new TeamActionFailure(mapTeamError(error));
}

export async function removeTeamMember(teamId: string, userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TeamActionFailure('offline');
  const { error } = await supabase.rpc('remove_team_member', {
    p_team_id: teamId,
    p_user_id: userId,
  });
  if (error) throw new TeamActionFailure(mapTeamError(error));
}

export async function transferTeamCaptain(teamId: string, newCaptainId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TeamActionFailure('offline');
  const { error } = await supabase.rpc('transfer_team_captain', {
    p_team_id: teamId,
    p_new_captain: newCaptainId,
  });
  if (error) throw new TeamActionFailure(mapTeamError(error));
}

export async function regenerateTeamInvite(teamId: string): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TeamActionFailure('offline');
  const { data, error } = await supabase.rpc('regenerate_team_invite', { p_team_id: teamId });
  if (error) throw new TeamActionFailure(mapTeamError(error));
  return String(data ?? '');
}

export async function disbandTeam(teamId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new TeamActionFailure('offline');
  const { error } = await supabase.rpc('disband_team', { p_team_id: teamId });
  if (error) throw new TeamActionFailure(mapTeamError(error));
}
