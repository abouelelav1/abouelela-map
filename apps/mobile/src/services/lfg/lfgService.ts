import type { HeroRole } from '@abouelela/shared';

import {
  mapLfgError,
  type CreateLfgInput,
  type LfgActionError,
  type LfgKind,
  type LfgLanguage,
  type LfgPostItem,
  type LfgRank,
} from '@/domain/lfg/rules';
import { getSupabaseClient } from '@/lib/supabase';

export class LfgActionFailure extends Error {
  constructor(readonly code: LfgActionError) {
    super(code);
    this.name = 'LfgActionFailure';
  }
}

export interface CaptainTeamChoice {
  id: string;
  name: string;
  tag: string;
}

export async function fetchLfgPosts(): Promise<LfgPostItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const nowIso = new Date().toISOString();
  const res = await supabase
    .from('lfg_posts')
    .select('id,user_id,kind,team_id,roles,rank,server_id,total_matches,min_total_matches,languages,note,expires_at,created_at')
    .is('deleted_at', null)
    .gt('expires_at', nowIso)
    .order('created_at', { ascending: false })
    .limit(60);

  if (res.error) throw new LfgActionFailure(mapLfgError(res.error));
  const rows = (res.data ?? []) as Record<string, unknown>[];
  if (!rows.length) return [];

  const userIds = [...new Set(rows.map((r) => String(r.user_id)))];
  const teamIds = [...new Set(rows.map((r) => (r.team_id ? String(r.team_id) : '')).filter(Boolean))];

  const [profilesRes, teamsRes] = await Promise.all([
    userIds.length
      ? supabase.from('profiles').select('id,display_name').in('id', userIds)
      : Promise.resolve({ data: [] }),
    teamIds.length
      ? supabase.from('teams').select('id,name,tag').in('id', teamIds)
      : Promise.resolve({ data: [] }),
  ]);

  const names = new Map(
    ((profilesRes.data ?? []) as { id: string; display_name: string | null }[]).map((p) => [
      p.id,
      p.display_name?.trim() || 'Player',
    ]),
  );
  const teams = new Map(
    ((teamsRes.data ?? []) as { id: string; name: string; tag: string }[]).map((t) => [t.id, t]),
  );

  return rows.map((r) => {
    const uid = String(r.user_id);
    const tid = r.team_id ? String(r.team_id) : null;
    const team = tid ? teams.get(tid) : undefined;
    return {
      id: String(r.id),
      userId: uid,
      authorName: names.get(uid) ?? 'Player',
      kind: String(r.kind) as LfgKind,
      teamId: tid,
      teamName: team?.name ?? null,
      teamTag: team?.tag ?? null,
      roles: Array.isArray(r.roles) ? (r.roles as HeroRole[]) : [],
      rank: String(r.rank) as LfgRank,
      serverId: String(r.server_id ?? ''),
      totalMatches: Number(r.total_matches ?? 0),
      minTotalMatches: Number(r.min_total_matches ?? 0),
      languages: Array.isArray(r.languages) ? (r.languages as LfgLanguage[]) : ['ar'],
      note: r.note ? String(r.note) : null,
      expiresAt: String(r.expires_at ?? ''),
      createdAt: String(r.created_at ?? ''),
    };
  });
}

export async function fetchCaptainedTeamsForLfg(userId: string | null): Promise<CaptainTeamChoice[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const { data } = await supabase
    .from('teams')
    .select('id,name,tag')
    .eq('captain_id', userId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  return (data ?? []) as CaptainTeamChoice[];
}

export async function createLfgPost(
  userId: string,
  input: Omit<CreateLfgInput, 'note'> & { note: string | null },
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new LfgActionFailure('offline');

  // server_id and total_matches are overwritten server-side by lfg_posts_guard trigger
  // from the player's active seasonal verification.
  const { error } = await supabase.from('lfg_posts').insert({
    user_id: userId,
    kind: input.kind,
    team_id: input.teamId,
    roles: input.roles,
    rank: input.rank,
    server_id: '0',
    total_matches: 0,
    min_total_matches: input.minTotalMatches,
    languages: input.languages,
    note: input.note,
  });

  if (error) throw new LfgActionFailure(mapLfgError(error));
}

export async function closeLfgPost(postId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new LfgActionFailure('offline');

  const { error } = await supabase
    .from('lfg_posts')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', postId);

  if (error) throw new LfgActionFailure(mapLfgError(error));
}
