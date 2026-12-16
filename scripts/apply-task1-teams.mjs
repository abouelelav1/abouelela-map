import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const mobile = join(root, 'apps', 'mobile');

function writeFile(relPath, content) {
  const full = join(mobile, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  console.log(`[ok] apps/mobile/${relPath}`);
}

// ---------------------------------------------------------------------------
// 1. Teams Domain Rules
// ---------------------------------------------------------------------------
writeFile(
  'src/domain/teams/rules.ts',
  `export type TeamMemberRole = 'captain' | 'member' | 'substitute';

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
`,
);

// ---------------------------------------------------------------------------
// 2. Unit Tests (inside __tests__ so tsconfig.json excludes & test runner includes)
// ---------------------------------------------------------------------------
writeFile(
  'src/domain/teams/__tests__/rules.test.ts',
  `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  countVerifiedMainPlayers,
  mapTeamError,
  normalizeInviteCode,
  validateCreateTeamInput,
} from '../rules';

describe('teams domain rules', () => {
  it('validates team name, tag and optional description', () => {
    assert.deepEqual(validateCreateTeamInput({ name: '  Cairo Kings  ', tag: ' cks ', description: '  Mythic squad ' }), {
      ok: true,
      value: { name: 'Cairo Kings', tag: 'CKS', description: 'Mythic squad' },
    });
    assert.deepEqual(validateCreateTeamInput({ name: 'ab', tag: 'CKS' }), { ok: false, error: 'bad_name' });
    assert.deepEqual(validateCreateTeamInput({ name: 'Cairo Kings', tag: 'TOOLONG' }), { ok: false, error: 'bad_tag' });
    assert.deepEqual(validateCreateTeamInput({ name: 'Cairo Kings', tag: 'A!' }), { ok: false, error: 'bad_tag' });
  });

  it('normalizes 10-character invite codes safely', () => {
    assert.deepEqual(normalizeInviteCode(' ab12-cd34 56 '), { ok: true, code: 'AB12CD3456' });
    assert.deepEqual(normalizeInviteCode('short'), { ok: false, error: 'bad_invite_code' });
  });

  it('counts only verified main players for 5v5 readiness', () => {
    const count = countVerifiedMainPlayers([
      { memberRole: 'captain', isVerified: true },
      { memberRole: 'member', isVerified: true },
      { memberRole: 'member', isVerified: false },
      { memberRole: 'substitute', isVerified: true },
    ]);
    assert.equal(count, 2);
  });

  it('maps database RPC errors cleanly', () => {
    assert.equal(mapTeamError({ message: 'active seasonal verification required' }), 'verification_required');
    assert.equal(mapTeamError({ message: 'invalid invite code' }), 'invalid_invite');
    assert.equal(mapTeamError({ message: 'roster is locked by an active tournament' }), 'roster_locked');
    assert.equal(mapTeamError({ message: 'duplicate key value violates unique constraint', code: '23505' }), 'name_or_tag_taken');
  });
});
`,
);

// ---------------------------------------------------------------------------
// 3. Supabase Teams Service
// ---------------------------------------------------------------------------
writeFile(
  'src/services/teams/teamsService.ts',
  `import {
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
`,
);

// ---------------------------------------------------------------------------
// 4. Teams List Screen (src/app/teams/index.tsx)
// ---------------------------------------------------------------------------
writeFile(
  'src/app/teams/index.tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { ChevronRight, Crown, Plus, Shield, ShieldAlert, UserPlus, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  normalizeInviteCode,
  validateCreateTeamInput,
  type TeamActionError,
  type TeamFormError,
} from '@/domain/teams/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  createTeam,
  fetchMyTeams,
  joinTeamByCode,
  TeamActionFailure,
} from '@/services/teams/teamsService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

const FORM_ERRORS: Record<TeamFormError, { ar: string; en: string }> = {
  bad_name: { ar: 'اسم الفريق لازم يكون بين 3 و 32 حرف.', en: 'Team name must be 3–32 characters.' },
  bad_tag: { ar: 'تاج الفريق من 2 إلى 5 حروف إنجليزية أو أرقام (مثال: EGY).', en: 'Tag must be 2–5 uppercase letters/numbers (e.g. EGY).' },
  bad_description: { ar: 'الوصف طويل جداً (الحد الأقصى 280 حرف).', en: 'Description max length is 280 characters.' },
  bad_invite_code: { ar: 'كود الدعوة لازم يكون 10 حروف وأرقام.', en: 'Invite code must be 10 alphanumeric characters.' },
};

const ACTION_ERRORS: Record<TeamActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت لتنفيذ العملية.', en: 'Internet connection is required.' },
  signed_out: { ar: 'سجل الدخول أولاً.', en: 'Please sign in first.' },
  verification_required: { ar: 'مطلوب توثيق حسابك الموسمي (90 يوم) لإنشاء فريق أو الانضمام.', en: 'Active 90-day verification is required.' },
  captain_limit: { ar: 'وصلت للحد الأقصى للفرق التي تقودها (3 فرق).', en: 'Captain limit reached (max 3 teams).' },
  name_or_tag_taken: { ar: 'اسم الفريق أو التاج مستخدم بالفعل. اختر اسماً آخر.', en: 'Team name or tag is already taken.' },
  invalid_invite: { ar: 'كود الدعوة غير صحيح أو منتهي.', en: 'Invalid invite code.' },
  already_member: { ar: 'أنت عضو في هذا الفريق بالفعل.', en: 'You are already a member of this team.' },
  team_full: { ar: 'الفريق مكتمل العدد حالياً.', en: 'This team is full.' },
  roster_locked: { ar: 'قائمة الفريق مقفلة بسبب مشاركته في بطولة جارية.', en: 'Roster is locked by an active tournament.' },
  captain_must_transfer: { ar: 'انقل القيادة لعضو آخر قبل مغادرة الفريق.', en: 'Transfer captaincy before leaving.' },
  not_allowed: { ar: 'هذا الإجراء متاح لكابتن الفريق فقط.', en: 'Captain permission required.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مرة أخرى.', en: 'Something went wrong. Please try again.' },
};

export default function TeamsListScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  const [modal, setModal] = useState<'create' | 'join' | null>(null);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [description, setDescription] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);

  const teamsQuery = useQuery({
    queryKey: ['teams', 'mine', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchMyTeams(userId),
  });

  const verificationQuery = useQuery({
    queryKey: ['verification', 'summary', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchPlayerVerification(userId),
  });

  const isVerified = verificationQuery.data?.effectiveStatus === 'approved';
  const teams = teamsQuery.data ?? [];

  const handleActionError = (err: unknown) => {
    const code: TeamActionError = err instanceof TeamActionFailure ? err.code : 'unknown';
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ACTION_ERRORS[code]));
  };

  const handleCreate = async () => {
    const check = validateCreateTeamInput({ name, tag, description });
    if (!check.ok) {
      Alert.alert(tx({ ar: 'راجع البيانات', en: 'Check details' }), tx(FORM_ERRORS[check.error]));
      return;
    }
    setBusy(true);
    try {
      const teamId = await createTeam(check.value);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModal(null);
      setName('');
      setTag('');
      setDescription('');
      await qc.invalidateQueries({ queryKey: ['teams'] });
      router.push(\`/teams/\${teamId}\` as Href);
    } catch (e) {
      handleActionError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    const check = normalizeInviteCode(inviteCode);
    if (!check.ok) {
      Alert.alert(tx({ ar: 'كود غير صالح', en: 'Invalid code' }), tx(FORM_ERRORS[check.error]));
      return;
    }
    setBusy(true);
    try {
      const teamId = await joinTeamByCode(check.code);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModal(null);
      setInviteCode('');
      await qc.invalidateQueries({ queryKey: ['teams'] });
      router.push(\`/teams/\${teamId}\` as Href);
    } catch (e) {
      handleActionError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={teamsQuery.isRefetching}
              onRefresh={() => void teamsQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'الفرق التنافسية (5v5)' : 'Competitive Teams (5v5)'}
            subtitle={isAr ? 'كوّن فريقك وشارك في بطولات MOBA PRO الرسمية' : 'Build your squad & enter official 5v5 brackets'}
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.iconBadge}>
                <Shield size={22} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'إدارة تشكيلتك 5v5' : 'Manage Your 5v5 Squad'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'بطولات 5v5 تتطلب 5 لاعبين أساسيين بحسابات موثّقة موسمياً (90 يوم).'
                    : '5v5 tournaments require 5 main players with active seasonal verification.'}
                </Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول لإدارة فرقك' : 'Sign in to manage teams'}
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : !isVerified ? (
              <View style={styles.gateBox}>
                <View style={styles.rowGap}>
                  <ShieldAlert size={16} color={colors.goldHighlight} />
                  <Text style={styles.gateText}>
                    {isAr ? 'وثّق حسابك الموسمي أولاً لتتمكن من إنشاء فريق أو الانضمام.' : 'Verify your account seasonally first to create or join a team.'}
                  </Text>
                </View>
                <GradientButton
                  label={isAr ? 'توثيق الحساب الآن' : 'Verify Account Now'}
                  variant="gold"
                  onPress={() => router.push('/account/verify' as Href)}
                />
              </View>
            ) : (
              <View style={styles.actionRow}>
                <Pressable onPress={() => setModal('create')} style={[styles.actionBtn, styles.primaryBtn]}>
                  <Plus size={16} color={colors.background} />
                  <Text style={styles.primaryBtnText}>{isAr ? 'إنشاء فريق' : 'Create Team'}</Text>
                </Pressable>
                <Pressable onPress={() => setModal('join')} style={[styles.actionBtn, styles.secondaryBtn]}>
                  <UserPlus size={16} color={colors.text} />
                  <Text style={styles.secondaryBtnText}>{isAr ? 'انضمام بكود' : 'Join by Code'}</Text>
                </Pressable>
              </View>
            )}
          </GradientCard>

          {userId ? (
            teamsQuery.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : teams.length === 0 ? (
              <GradientCard contentStyle={styles.centerBox}>
                <Users size={32} color={colors.textSecondary} />
                <Text style={styles.emptyTitle}>{isAr ? 'لست منضماً لأي فريق بعد' : 'No teams yet'}</Text>
                <Text style={styles.muted}>
                  {isAr
                    ? 'أنشئ فريقك الخاص وشارك كود الدعوة مع أصدقائك، أو انضم لفريق موجود.'
                    : 'Create your own squad and share the invite code, or join an existing team.'}
                </Text>
              </GradientCard>
            ) : (
              teams.map((team, idx) => (
                <Animated.View key={team.id} entering={FadeInDown.delay(idx * 45).duration(240)}>
                  <Pressable
                    onPress={() => router.push(\`/teams/\${team.id}\` as Href)}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <GradientCard contentStyle={styles.teamCard}>
                      <View style={styles.teamTop}>
                        <View style={styles.tagBox}>
                          <Text style={styles.tagText}>{team.tag}</Text>
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.teamName}>{team.name}</Text>
                          <View style={styles.metaRow}>
                            <Users size={13} color={colors.primaryHover} />
                            <Text numeric style={styles.metaText}>
                              {team.memberCount} / {team.maxMembers}
                            </Text>
                            {team.myRole === 'captain' ? (
                              <View style={styles.captainPill}>
                                <Crown size={11} color={colors.goldHighlight} />
                                <Text style={styles.captainText}>{isAr ? 'كابتن' : 'Captain'}</Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                        <ChevronRight size={18} color={colors.textSecondary} />
                      </View>
                      {team.description ? (
                        <Text style={styles.descText} numberOfLines={2}>{team.description}</Text>
                      ) : null}
                    </GradientCard>
                  </Pressable>
                </Animated.View>
              ))
            )
          ) : null}
        </ScrollView>

        {/* Create / Join Modal */}
        <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={() => setModal(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>
                  {modal === 'create'
                    ? isAr ? 'إنشاء فريق تنافسي جديد' : 'Create Competitive Team'
                    : isAr ? 'الانضمام لفريق بكود الدعوة' : 'Join Team via Invite Code'}
                </Text>
                <Pressable onPress={() => setModal(null)} hitSlop={8}>
                  <X size={20} color={colors.textSecondary} />
                </Pressable>
              </View>

              {modal === 'create' ? (
                <>
                  <View>
                    <Text style={styles.label}>{isAr ? 'اسم الفريق' : 'Team Name'}</Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder={isAr ? 'مثال: Cairo Mythics' : 'e.g. Cairo Mythics'}
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View>
                    <Text style={styles.label}>{isAr ? 'تاج الفريق (2–5 حروف إنجليزية/أرقام)' : 'Team Tag (2–5 chars)'}</Text>
                    <TextInput
                      value={tag}
                      onChangeText={(v) => setTag(v.toUpperCase())}
                      maxLength={5}
                      autoCapitalize="characters"
                      placeholder="EGY"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View>
                    <Text style={styles.label}>{isAr ? 'وصف قصير (اختياري)' : 'Description (optional)'}</Text>
                    <TextInput
                      value={description}
                      onChangeText={setDescription}
                      placeholder={isAr ? 'فريق بطولات موبا برو...' : 'Competitive MLBB squad...'}
                      placeholderTextColor={colors.textMuted}
                      multiline
                      style={[styles.input, styles.textArea]}
                    />
                  </View>
                  <GradientButton
                    label={busy ? (isAr ? 'جاري الإنشاء...' : 'Creating...') : isAr ? 'إنشاء الفريق الآن' : 'Create Team'}
                    variant="gold"
                    disabled={busy}
                    onPress={() => void handleCreate()}
                  />
                </>
              ) : (
                <>
                  <View>
                    <Text style={styles.label}>{isAr ? 'كود الدعوة (10 خانات)' : '10-Character Invite Code'}</Text>
                    <TextInput
                      value={inviteCode}
                      onChangeText={(v) => setInviteCode(v.toUpperCase())}
                      autoCapitalize="characters"
                      placeholder="A1B2C3D4E5"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <GradientButton
                    label={busy ? (isAr ? 'جاري الانضمام...' : 'Joining...') : isAr ? 'انضمام للفريق' : 'Join Squad'}
                    variant="gold"
                    disabled={busy}
                    onPress={() => void handleJoin()}
                  />
                </>
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBadge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  gateBox: { gap: spacing.sm },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gateText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  primaryBtn: { backgroundColor: colors.goldHighlight },
  primaryBtnText: { color: colors.background, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  secondaryBtn: { backgroundColor: colors.chip, borderWidth: 1, borderColor: colors.glowBorder },
  secondaryBtnText: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  teamCard: { padding: spacing.lg, gap: spacing.sm },
  teamTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tagBox: {
    minWidth: 52,
    height: 44,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.black },
  teamName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  metaText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  captainPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
  },
  captainText: { color: colors.goldHighlight, fontSize: 10, fontWeight: fontWeight.black },
  descText: { color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.glowBorder,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, marginBottom: 4, textAlign: 'left' },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: fontSize.md,
  },
  textArea: { minHeight: 72, textAlignVertical: 'top' },
});
`,
);

// ---------------------------------------------------------------------------
// 5. Team Detail & Roster Management Screen (src/app/teams/[id].tsx)
// ---------------------------------------------------------------------------
writeFile(
  'src/app/teams/[id].tsx',
  `import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import {
  BadgeCheck,
  Copy,
  Crown,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientCard } from '@/components/ui/GradientCard';
import { countVerifiedMainPlayers, type TeamActionError } from '@/domain/teams/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  disbandTeam,
  fetchTeamDetail,
  leaveTeam,
  regenerateTeamInvite,
  removeTeamMember,
  TeamActionFailure,
  transferTeamCaptain,
} from '@/services/teams/teamsService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

const ERRORS: Record<TeamActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت.', en: 'Internet connection required.' },
  signed_out: { ar: 'سجل الدخول أولاً.', en: 'Sign in required.' },
  verification_required: { ar: 'مطلوب توثيق موسمي نشط.', en: 'Active seasonal verification required.' },
  captain_limit: { ar: 'وصلت للحد الأقصى للفرق.', en: 'Captain team limit reached.' },
  name_or_tag_taken: { ar: 'الاسم أو التاج محجوز.', en: 'Name or tag already taken.' },
  invalid_invite: { ar: 'كود الدعوة غير صحيح.', en: 'Invalid invite code.' },
  already_member: { ar: 'عضو بالفعل.', en: 'Already a member.' },
  team_full: { ar: 'الفريق مكتمل.', en: 'Team is full.' },
  roster_locked: { ar: 'الفريق مسجل في بطولة جارية ولا يمكن تعديل التشكيلة الآن.', en: 'Roster is locked by an active tournament.' },
  captain_must_transfer: { ar: 'انقل القيادة لعضو آخر قبل المغادرة.', en: 'Transfer captaincy before leaving.' },
  not_allowed: { ar: 'غير مسموح بهذا الإجراء.', en: 'Not allowed.' },
  unknown: { ar: 'حدث خطأ غير متوقع.', en: 'Unexpected error.' },
};

export default function TeamDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const teamId = typeof id === 'string' ? id : '';
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['teams', 'detail', teamId],
    enabled: Boolean(teamId),
    queryFn: () => fetchTeamDetail(teamId),
  });

  const team = query.data;
  const isCaptain = Boolean(userId && team?.captainId === userId);
  const isMember = Boolean(userId && team?.members.some((m) => m.userId === userId));
  const verifiedMainCount = team ? countVerifiedMainPlayers(team.members) : 0;
  const readyFor5v5 = verifiedMainCount >= 5;

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['teams', 'detail', teamId] }),
      qc.invalidateQueries({ queryKey: ['teams', 'mine'] }),
    ]);
  };

  const showError = (err: unknown) => {
    const code: TeamActionError = err instanceof TeamActionFailure ? err.code : 'unknown';
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ERRORS[code]));
  };

  const copyCode = async () => {
    if (!team?.inviteCode) return;
    await Clipboard.setStringAsync(team.inviteCode);
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    Alert.alert(
      tx({ ar: 'تم نسخ الكود', en: 'Invite code copied' }),
      tx({ ar: \`شارك الكود \${team.inviteCode} مع زملائك للانضمام.\`, en: \`Share \${team.inviteCode} with your teammates.\` }),
    );
  };

  const handleRegenerate = async () => {
    if (!team) return;
    setBusy(true);
    try {
      await regenerateTeamInvite(team.id);
      await refresh();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = (memberId: string, memberName: string) => {
    if (!team) return;
    Alert.alert(
      tx({ ar: 'إزالة لاعب', en: 'Remove player' }),
      tx({ ar: \`هل تريد إزالة \${memberName} من الفريق؟\`, en: \`Remove \${memberName} from the team?\` }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'إزالة', en: 'Remove' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void removeTeamMember(team.id, memberId)
              .then(refresh)
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  const handleTransfer = (memberId: string, memberName: string) => {
    if (!team) return;
    Alert.alert(
      tx({ ar: 'نقل القيادة', en: 'Transfer captaincy' }),
      tx({ ar: \`نقل قيادة الفريق إلى \${memberName}؟\`, en: \`Make \${memberName} the new team captain?\` }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'تأكيد', en: 'Confirm' }),
          onPress: () => {
            setBusy(true);
            void transferTeamCaptain(team.id, memberId)
              .then(refresh)
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  const handleLeave = () => {
    if (!team) return;
    Alert.alert(
      tx({ ar: 'مغادرة الفريق', en: 'Leave team' }),
      tx({ ar: 'هل أنت متأكد من مغادرة الفريق؟', en: 'Are you sure you want to leave this team?' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'مغادرة', en: 'Leave' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void leaveTeam(team.id)
              .then(async () => {
                await refresh();
                router.back();
              })
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  const handleDisband = () => {
    if (!team) return;
    Alert.alert(
      tx({ ar: 'حل الفريق نهائياً', en: 'Disband team' }),
      tx({ ar: 'سيتم حذف الفريق وإلغاء كود الدعوة. هل تريد المتابعة؟', en: 'This will disband the team permanently. Continue?' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'حل الفريق', en: 'Disband' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void disbandTeam(team.id)
              .then(async () => {
                await refresh();
                router.back();
              })
              .catch(showError)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={team ? \`[\${team.tag}] \${team.name}\` : isAr ? 'تفاصيل الفريق' : 'Team'}
            subtitle={team ? \`\${team.members.length} / \${team.maxMembers} \${isAr ? 'أعضاء' : 'Members'}\` : undefined}
          />

          {query.isPending ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.goldHighlight} />
            </View>
          ) : !team ? (
            <GradientCard contentStyle={styles.centerBox}>
              <Text style={styles.muted}>{isAr ? 'الفريق غير موجود أو تم حله.' : 'Team not found.'}</Text>
            </GradientCard>
          ) : (
            <>
              {/* 5v5 Readiness Card */}
              <GradientCard variant="highlight" contentStyle={styles.block}>
                {team.description ? <Text style={styles.desc}>{team.description}</Text> : null}
                <View style={[styles.readinessBanner, readyFor5v5 ? styles.readyOk : styles.readyWarn]}>
                  {readyFor5v5 ? (
                    <BadgeCheck size={18} color={colors.success} />
                  ) : (
                    <ShieldAlert size={18} color={colors.goldHighlight} />
                  )}
                  <Text style={styles.readinessText}>
                    {readyFor5v5
                      ? isAr
                        ? \`الفريق جاهز لبطولات 5v5 (\${verifiedMainCount} لاعبين موثقين)\`
                        : \`Ready for 5v5 tournaments (\${verifiedMainCount} verified main players)\`
                      : isAr
                        ? \`محتاج \${5 - verifiedMainCount} لاعب موثق إضافي للتسجيل في بطولات 5v5\`
                        : \`Need \${5 - verifiedMainCount} more verified main player(s) for 5v5\`}
                  </Text>
                </View>

                {/* Invite Code */}
                {team.inviteCode ? (
                  <View style={styles.inviteBox}>
                    <View style={styles.flex}>
                      <Text style={styles.inviteLabel}>{isAr ? 'كود دعوة الأعضاء' : 'Squad Invite Code'}</Text>
                      <Text numeric style={styles.inviteCode}>{team.inviteCode}</Text>
                    </View>
                    <Pressable onPress={() => void copyCode()} style={styles.iconBtn} accessibilityLabel="Copy invite code">
                      <Copy size={16} color={colors.goldHighlight} />
                    </Pressable>
                    {isCaptain ? (
                      <Pressable
                        onPress={() => void handleRegenerate()}
                        disabled={busy}
                        style={styles.iconBtn}
                        accessibilityLabel="Regenerate invite code"
                      >
                        <RefreshCw size={16} color={colors.text} />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </GradientCard>

              {/* Roster */}
              <View style={styles.sectionHead}>
                <Users size={16} color={colors.goldHighlight} />
                <Text style={styles.sectionTitle}>
                  {isAr ? \`تشكيلة الفريق (\${team.members.length})\` : \`Team Roster (\${team.members.length})\`}
                </Text>
              </View>

              <GradientCard contentStyle={styles.rosterCard}>
                {team.members.map((m, idx) => (
                  <View key={m.userId} style={[styles.memberRow, idx > 0 && styles.memberDivider]}>
                    <View style={styles.flex}>
                      <View style={styles.nameRow}>
                        {m.memberRole === 'captain' ? <Crown size={14} color={colors.goldHighlight} /> : null}
                        <Text style={styles.memberName}>{m.displayName}</Text>
                      </View>
                      <Text style={m.isVerified ? styles.verifiedTag : styles.unverifiedTag}>
                        {m.isVerified
                          ? isAr ? 'موثق موسمياً ✓' : 'Seasonally Verified ✓'
                          : isAr ? 'غير موثق' : 'Unverified'}
                      </Text>
                    </View>

                    {isCaptain && m.userId !== userId ? (
                      <View style={styles.memberActions}>
                        <Pressable
                          onPress={() => handleTransfer(m.userId, m.displayName)}
                          disabled={busy}
                          style={styles.smallBtn}
                        >
                          <Crown size={14} color={colors.goldHighlight} />
                        </Pressable>
                        <Pressable
                          onPress={() => handleRemove(m.userId, m.displayName)}
                          disabled={busy}
                          style={[styles.smallBtn, styles.dangerBtn]}
                        >
                          <UserMinus size={14} color={colors.danger} />
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                ))}
              </GradientCard>

              {/* Leave / Disband */}
              {isCaptain ? (
                <Pressable onPress={handleDisband} disabled={busy} style={styles.dangerAction}>
                  <Trash2 size={16} color={colors.danger} />
                  <Text style={styles.dangerActionText}>{isAr ? 'حل الفريق نهائياً' : 'Disband Team'}</Text>
                </Pressable>
              ) : isMember ? (
                <Pressable onPress={handleLeave} disabled={busy} style={styles.dangerAction}>
                  <LogOut size={16} color={colors.danger} />
                  <Text style={styles.dangerActionText}>{isAr ? 'مغادرة الفريق' : 'Leave Team'}</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  block: { padding: spacing.lg, gap: spacing.md },
  desc: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  readinessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  readyOk: { backgroundColor: colors.successMuted, borderColor: colors.success },
  readyWarn: { backgroundColor: colors.goldMuted, borderColor: 'rgba(245,158,11,0.45)' },
  readinessText: { flex: 1, color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  inviteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(9,9,15,0.72)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  inviteLabel: { color: colors.textSecondary, fontSize: 11, textAlign: 'left' },
  inviteCode: { color: colors.goldHighlight, fontSize: fontSize.lg, fontWeight: fontWeight.black, letterSpacing: 1.5, textAlign: 'left' },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  sectionTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  rosterCard: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  memberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, gap: spacing.sm },
  memberDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  memberName: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  verifiedTag: { color: colors.success, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, marginTop: 2, textAlign: 'left' },
  unverifiedTag: { color: colors.warning, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, marginTop: 2, textAlign: 'left' },
  memberActions: { flexDirection: 'row', gap: spacing.xs },
  smallBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtn: { backgroundColor: colors.dangerMuted, borderColor: 'rgba(239,68,68,0.4)' },
  dangerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: radius.md,
    backgroundColor: colors.dangerMuted,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  dangerActionText: { color: colors.danger, fontSize: fontSize.sm, fontWeight: fontWeight.black },
});
`,
);

// ---------------------------------------------------------------------------
// 6. Wire /teams into _layout.tsx, compete.tsx, and tournaments/[id].tsx
// ---------------------------------------------------------------------------
const layoutPath = join(mobile, 'src/app/_layout.tsx');
if (existsSync(layoutPath)) {
  const txt = readFileSync(layoutPath, 'utf8');
  if (!txt.includes('name="teams/index"')) {
    writeFileSync(
      layoutPath,
      txt.replace(
        `<Stack.Screen name="tournaments/[id]" options={{ animation: 'slide_from_right' }} />`,
        `<Stack.Screen name="tournaments/[id]" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="teams/index" options={{ animation: 'slide_from_right' }} />
              <Stack.Screen name="teams/[id]" options={{ animation: 'slide_from_right' }} />`,
      ),
      'utf8',
    );
    console.log('[ok] apps/mobile/src/app/_layout.tsx updated');
  }
}

const competePath = join(mobile, 'src/app/(tabs)/compete.tsx');
if (existsSync(competePath)) {
  const txt = readFileSync(competePath, 'utf8');
  if (!txt.includes("'/teams'")) {
    const updated = txt.replace(
      `<GradientButton\n              label={isAr ? 'دخول ساحة البطولات' : 'Enter Tournaments Arena'}\n              variant="gold"\n              onPress={openTournaments}\n            />`,
      `<GradientButton
              label={isAr ? 'دخول ساحة البطولات' : 'Enter Tournaments Arena'}
              variant="gold"
              onPress={openTournaments}
            />
            <GradientButton
              label={isAr ? 'إدارة الفرق (5v5)' : 'Manage Teams (5v5)'}
              variant="primary"
              onPress={() => router.push('/teams' as Href)}
            />`,
    );
    writeFileSync(competePath, updated, 'utf8');
    console.log('[ok] apps/mobile/src/app/(tabs)/compete.tsx updated');
  }
}

const tourDetailPath = join(mobile, 'src/app/tournaments/[id].tsx');
if (existsSync(tourDetailPath)) {
  const txt = readFileSync(tourDetailPath, 'utf8');
  if (!txt.includes("'/teams'")) {
    const updated = txt.replace(
      `<Text style={styles.warnText}>\n                            {isAr ? 'بطولة 5v5 تتطلب أن تكون كابتن فريق مكون من 5 لاعبين موثقين.' : '5v5 requires captaining a team with 5 verified players.'}\n                          </Text>`,
      `<View style={{ gap: spacing.xs }}>
                            <Text style={styles.warnText}>
                              {isAr ? 'بطولة 5v5 تتطلب أن تكون كابتن فريق مكون من 5 لاعبين موثقين.' : '5v5 requires captaining a team with 5 verified players.'}
                            </Text>
                            <GradientButton
                              label={isAr ? 'إنشاء أو إدارة فريق 5v5' : 'Create / Manage 5v5 Team'}
                              onPress={() => router.push('/teams' as Href)}
                            />
                          </View>`,
    );
    writeFileSync(tourDetailPath, updated, 'utf8');
    console.log('[ok] apps/mobile/src/app/tournaments/[id].tsx updated');
  }
}

console.log('\n=== Running Mobile Unit Tests & Typecheck ===');
execSync('npm --prefix apps/mobile test', { stdio: 'inherit' });
execSync('npm --prefix apps/mobile run typecheck', { stdio: 'inherit' });
console.log('\nTASK 1 COMPLETE! Teams 5v5 screens, RPCs & tests are green.');