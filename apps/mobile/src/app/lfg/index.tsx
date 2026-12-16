import type { HeroRole } from '@abouelela/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import {
  BadgeCheck,
  Globe,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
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
  filterLfgPosts,
  LFG_LIMITS,
  LFG_RANK_LABELS,
  LFG_RANKS,
  LFG_ROLE_LABELS,
  LFG_ROLES,
  validateCreateLfgInput,
  type LfgActionError,
  type LfgFormError,
  type LfgKind,
  type LfgLanguage,
  type LfgRank,
} from '@/domain/lfg/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  closeLfgPost,
  createLfgPost,
  fetchCaptainedTeamsForLfg,
  fetchLfgPosts,
  LfgActionFailure,
} from '@/services/lfg/lfgService';
import { fetchPlayerVerification } from '@/services/verification/verificationService';
import { colors, fontSize, fontWeight, gradients, radius, roleColors, spacing } from '@/theme';

const FORM_ERRORS: Record<LfgFormError, { ar: string; en: string }> = {
  team_required: { ar: 'اختر الفريق الذي تبحث له عن لاعبين.', en: 'Select the team you are recruiting for.' },
  bad_roles: { ar: 'اختر من 1 إلى 5 رولات.', en: 'Select between 1 and 5 roles.' },
  bad_rank: { ar: 'اختر الرتبة الحالية.', en: 'Select a valid rank.' },
  bad_min_matches: { ar: 'الحد الأدنى للمباريات يجب أن يكون رقماً صحيحاً.', en: 'Minimum matches must be a valid number.' },
  bad_languages: { ar: 'اختر لغة تواصل واحدة على الأقل.', en: 'Select at least one language.' },
  bad_note: { ar: 'الملاحظة طويلة جداً (الحد الأقصى 280 حرف).', en: 'Note exceeds 280 characters.' },
};

const ACTION_ERRORS: Record<LfgActionError, { ar: string; en: string }> = {
  offline: { ar: 'محتاج اتصال بالإنترنت.', en: 'Internet connection required.' },
  signed_out: { ar: 'سجل الدخول أولاً لاستعراض ونشر إعلانات البحث.', en: 'Please sign in first.' },
  verification_required: { ar: 'مطلوب توثيق حسابك الموسمي (90 يوم) لنشر إعلان LFG.', en: 'Active 90-day verification is required to post.' },
  captain_only: { ar: 'كابتن الفريق فقط يمكنه نشر إعلان باسم الفريق.', en: 'Only the team captain can post for a team.' },
  post_limit_reached: { ar: 'وصلت للحد الأقصى (3 إعلانات نشطة). أغلق إعلاناً قديماً أولاً.', en: 'Active post limit reached (3). Close an old post first.' },
  unknown: { ar: 'حدث خطأ غير متوقع. حاول مرة أخرى.', en: 'Something went wrong. Please try again.' },
};

const RANK_FILTER_CHIPS: readonly { value: 'all' | LfgRank; ar: string; en: string }[] = [
  { value: 'all', ar: 'كل الرتب', en: 'All Ranks' },
  { value: 'epic', ar: 'Epic+', en: 'Epic+' },
  { value: 'legend', ar: 'Legend+', en: 'Legend+' },
  { value: 'mythic', ar: 'Mythic+', en: 'Mythic+' },
  { value: 'mythical_glory', ar: 'Glory+', en: 'Glory+' },
];

export default function LfgScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const tx = (m: { ar: string; en: string }) => (isAr ? m.ar : m.en);
  const { userId } = useAuthSession();
  const qc = useQueryClient();

  // Filters
  const [kindFilter, setKindFilter] = useState<'all' | LfgKind>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | HeroRole>('all');
  const [minRankFilter, setMinRankFilter] = useState<'all' | LfgRank>('all');

  // Create Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [kind, setKind] = useState<LfgKind>('player_looking_for_team');
  const [teamId, setTeamId] = useState<string | null>(null);
  const [roles, setRoles] = useState<HeroRole[]>(['fighter']);
  const [rank, setRank] = useState<LfgRank>('mythic');
  const [minMatches, setMinMatches] = useState('0');
  const [languages, setLanguages] = useState<LfgLanguage[]>(['ar']);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const postsQuery = useQuery({
    queryKey: ['lfg', 'posts', userId],
    enabled: Boolean(userId),
    queryFn: fetchLfgPosts,
  });

  const teamsQuery = useQuery({
    queryKey: ['lfg', 'captain-teams', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchCaptainedTeamsForLfg(userId),
  });

  const verificationQuery = useQuery({
    queryKey: ['verification', 'summary', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchPlayerVerification(userId),
  });

  const isVerified = verificationQuery.data?.effectiveStatus === 'approved';
  const captainedTeams = teamsQuery.data ?? [];

  const filteredPosts = useMemo(
    () =>
      filterLfgPosts(postsQuery.data ?? [], {
        kind: kindFilter,
        role: roleFilter,
        minRank: minRankFilter,
      }),
    [postsQuery.data, kindFilter, roleFilter, minRankFilter],
  );

  const showError = (err: unknown) => {
    const code: LfgActionError = err instanceof LfgActionFailure ? err.code : 'unknown';
    Alert.alert(tx({ ar: 'تنبيه', en: 'Notice' }), tx(ACTION_ERRORS[code]));
  };

  const toggleRole = (r: HeroRole) => {
    setRoles((prev) => {
      if (prev.includes(r)) return prev.filter((item) => item !== r);
      if (prev.length >= LFG_LIMITS.maxRoles) return prev;
      return [...prev, r];
    });
  };

  const toggleLanguage = (l: LfgLanguage) => {
    setLanguages((prev) => {
      if (prev.includes(l)) return prev.length > 1 ? prev.filter((x) => x !== l) : prev;
      return [...prev, l];
    });
  };

  const handlePublish = async () => {
    if (!userId) return;
    const chosenTeam = kind === 'team_looking_for_player' ? teamId ?? captainedTeams[0]?.id ?? null : null;
    const parsed = validateCreateLfgInput({
      kind,
      teamId: chosenTeam,
      roles,
      rank,
      minTotalMatches: Number(minMatches || '0'),
      languages,
      note,
    });
    if (!parsed.ok) {
      Alert.alert(tx({ ar: 'راجع البيانات', en: 'Check details' }), tx(FORM_ERRORS[parsed.error]));
      return;
    }

    setBusy(true);
    try {
      await createLfgPost(userId, parsed.value);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModalOpen(false);
      setNote('');
      await qc.invalidateQueries({ queryKey: ['lfg', 'posts'] });
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleClosePost = (postId: string) => {
    Alert.alert(
      tx({ ar: 'إغلاق الإعلان', en: 'Close post' }),
      tx({ ar: 'هل تريد إزالة هذا الإعلان من القائمة؟', en: 'Remove this post from the LFG feed?' }),
      [
        { text: tx({ ar: 'إلغاء', en: 'Cancel' }), style: 'cancel' },
        {
          text: tx({ ar: 'إغلاق', en: 'Close' }),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void closeLfgPost(postId)
              .then(() => qc.invalidateQueries({ queryKey: ['lfg', 'posts'] }))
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
              refreshing={postsQuery.isRefetching}
              onRefresh={() => void postsQuery.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'البحث عن لاعبين وفرق (LFG)' : 'Find Players & Teams (LFG)'}
            subtitle={isAr ? 'بيانات السيرفر والمباريات موثّقة تلقائياً من حساب اللاعب' : 'Verified server & total matches pulled directly from seasonal check'}
          />

          {/* Top Action / Gate Banner */}
          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.iconWrap}>
                <Search size={20} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'كوّن تشكيلتك بسرعة وأمان' : 'Build Your Squad Faster'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'كل إعلان هنا مرتبط بتوثيق الـ 90 يوم: عدد المباريات والسيرفر حقيقي 100%.'
                    : 'Every post displays verified total matches & server ID from 90-day verification.'}
                </Text>
              </View>
            </View>

            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول للاستعراض والنشر' : 'Sign in to browse & post'}
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : !isVerified ? (
              <View style={styles.gateBox}>
                <View style={styles.rowGap}>
                  <ShieldAlert size={16} color={colors.goldHighlight} />
                  <Text style={styles.gateText}>
                    {isAr ? 'يمكنك التصفح الآن، ويلزم توثيق حسابك الموسمي لنشر إعلان.' : 'You can browse now; seasonal verification is required to publish a post.'}
                  </Text>
                </View>
                <GradientButton
                  label={isAr ? 'توثيق الحساب الآن' : 'Verify Account'}
                  variant="gold"
                  onPress={() => router.push('/account/verify' as Href)}
                />
              </View>
            ) : (
              <GradientButton
                label={isAr ? '+ نشر إعلان بحث جديد' : '+ Publish New LFG Post'}
                variant="gold"
                onPress={() => setModalOpen(true)}
              />
            )}
          </GradientCard>

          {userId ? (
            <>
              {/* Kind Filter */}
              <View style={styles.filterRow}>
                {(
                  [
                    { key: 'all', ar: 'الكل', en: 'All' },
                    { key: 'player_looking_for_team', ar: 'لاعب يبحث عن فريق', en: 'Players LFT' },
                    { key: 'team_looking_for_player', ar: 'فريق يبحث عن لاعب', en: 'Teams LFP' },
                  ] as const
                ).map((item) => {
                  const active = kindFilter === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => setKindFilter(item.key)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {isAr ? item.ar : item.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Role Filter Strip */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hStrip}>
                <Pressable
                  onPress={() => setRoleFilter('all')}
                  style={[styles.chip, roleFilter === 'all' && styles.chipActive]}
                >
                  <Text style={[styles.chipText, roleFilter === 'all' && styles.chipTextActive]}>
                    {isAr ? 'كل الرولات' : 'All Roles'}
                  </Text>
                </Pressable>
                {LFG_ROLES.map((r) => {
                  const active = roleFilter === r;
                  const accent = roleColors[r];
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setRoleFilter(r)}
                      style={[styles.chip, active && { borderColor: accent, backgroundColor: colors.primaryMuted }]}
                    >
                      <View style={[styles.roleDot, { backgroundColor: accent }]} />
                      <Text style={[styles.chipText, active && { color: colors.text }]}>
                        {tx(LFG_ROLE_LABELS[r])}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Rank Filter Strip */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hStrip}>
                {RANK_FILTER_CHIPS.map((c) => {
                  const active = minRankFilter === c.value;
                  return (
                    <Pressable
                      key={c.value}
                      onPress={() => setMinRankFilter(c.value)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {isAr ? c.ar : c.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Posts Feed */}
              {postsQuery.isPending ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color={colors.goldHighlight} />
                </View>
              ) : filteredPosts.length === 0 ? (
                <GradientCard contentStyle={styles.centerBox}>
                  <Users size={30} color={colors.textSecondary} />
                  <Text style={styles.emptyTitle}>{isAr ? 'لا توجد إعلانات مطابقة حالياً' : 'No matching posts yet'}</Text>
                  <Text style={styles.muted}>
                    {isAr ? 'جرّب تغيير الفلاتر أو انشر إعلانك الأول الآن.' : 'Try adjusting your filters or publish the first post.'}
                  </Text>
                </GradientCard>
              ) : (
                filteredPosts.map((post, idx) => {
                  const isTeamPost = post.kind === 'team_looking_for_player';
                  const isMine = post.userId === userId;
                  return (
                    <Animated.View key={post.id} entering={FadeInDown.delay(idx * 40).duration(240)}>
                      <GradientCard contentStyle={styles.postCard}>
                        <View style={styles.postHead}>
                          <View style={[styles.kindPill, isTeamPost ? styles.kindGold : styles.kindPurple]}>
                            {isTeamPost ? (
                              <Shield size={12} color={colors.goldHighlight} />
                            ) : (
                              <Swords size={12} color={colors.primaryHover} />
                            )}
                            <Text style={[styles.kindText, { color: isTeamPost ? colors.goldHighlight : colors.text }]}>
                              {isTeamPost
                                ? isAr ? 'فريق يبحث عن لاعب' : 'Team Recruiting'
                                : isAr ? 'لاعب يبحث عن فريق' : 'Player LFT'}
                            </Text>
                          </View>

                          {isMine ? (
                            <Pressable onPress={() => handleClosePost(post.id)} disabled={busy} hitSlop={8}>
                              <Trash2 size={16} color={colors.danger} />
                            </Pressable>
                          ) : null}
                        </View>

                        <View style={styles.titleRow}>
                          <Text style={styles.postTitle}>
                            {isTeamPost && post.teamName ? `[${post.teamTag}] ${post.teamName}` : post.authorName}
                          </Text>
                          <BadgeCheck size={16} color={colors.success} />
                        </View>

                        <View style={styles.statsStrip}>
                          <View style={styles.statBadge}>
                            <Text style={styles.statLabel}>{tx(LFG_RANK_LABELS[post.rank])}</Text>
                          </View>
                          <View style={styles.statBadge}>
                            <Text numeric style={styles.statLabel}>
                              {post.totalMatches.toLocaleString()} {isAr ? 'مباراة' : 'matches'}
                            </Text>
                          </View>
                          <View style={styles.statBadge}>
                            <Text numeric style={styles.statLabel}>S:{post.serverId}</Text>
                          </View>
                          <View style={styles.statBadge}>
                            <Globe size={11} color={colors.textSecondary} />
                            <Text style={styles.statLabel}>{post.languages.join('/').toUpperCase()}</Text>
                          </View>
                        </View>

                        <View style={styles.rolesWrap}>
                          {post.roles.map((r) => (
                            <View key={r} style={[styles.rolePill, { borderColor: roleColors[r] }]}>
                              <View style={[styles.roleDot, { backgroundColor: roleColors[r] }]} />
                              <Text style={styles.rolePillText}>{tx(LFG_ROLE_LABELS[r])}</Text>
                            </View>
                          ))}
                        </View>

                        {post.minTotalMatches > 0 ? (
                          <Text style={styles.minMatchesText}>
                            {isAr
                              ? `الحد الأدنى المطلوب: ${post.minTotalMatches.toLocaleString()} مباراة`
                              : `Minimum required: ${post.minTotalMatches.toLocaleString()} matches`}
                          </Text>
                        ) : null}

                        {post.note ? <Text style={styles.noteText}>{post.note}</Text> : null}

                        {isTeamPost && post.teamId ? (
                          <Pressable
                            onPress={() => router.push(`/teams/${post.teamId}` as Href)}
                            style={styles.viewTeamBtn}
                          >
                            <Text style={styles.viewTeamText}>{isAr ? 'عرض صفحة الفريق' : 'View Squad Profile'}</Text>
                          </Pressable>
                        ) : null}
                      </GradientCard>
                    </Animated.View>
                  );
                })
              )}
            </>
          ) : null}
        </ScrollView>

        {/* Create LFG Post Modal */}
        <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <View style={styles.modalSheet}>
                <View style={styles.modalHead}>
                  <Text style={styles.modalTitle}>{isAr ? 'نشر إعلان LFG جديد' : 'Publish LFG Post'}</Text>
                  <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                    <X size={20} color={colors.textSecondary} />
                  </Pressable>
                </View>

                {/* Post Kind */}
                <View style={styles.filterRow}>
                  <Pressable
                    onPress={() => setKind('player_looking_for_team')}
                    style={[styles.chip, styles.flex, kind === 'player_looking_for_team' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, kind === 'player_looking_for_team' && styles.chipTextActive]}>
                      {isAr ? 'أنا لاعب أبحث عن فريق' : 'Player LFT'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setKind('team_looking_for_player')}
                    style={[styles.chip, styles.flex, kind === 'team_looking_for_player' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, kind === 'team_looking_for_player' && styles.chipTextActive]}>
                      {isAr ? 'فريقي يبحث عن لاعبين' : 'Team Recruiting'}
                    </Text>
                  </Pressable>
                </View>

                {/* Team Selector when recruiting */}
                {kind === 'team_looking_for_player' ? (
                  captainedTeams.length > 0 ? (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.label}>{isAr ? 'اختر فريقك:' : 'Select your team:'}</Text>
                      <View style={styles.rolesWrap}>
                        {captainedTeams.map((t) => {
                          const active = (teamId ?? captainedTeams[0]?.id) === t.id;
                          return (
                            <Pressable
                              key={t.id}
                              onPress={() => setTeamId(t.id)}
                              style={[styles.chip, active && styles.chipActive]}
                            >
                              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                [{t.tag}] {t.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => {
                        setModalOpen(false);
                        router.push('/teams' as Href);
                      }}
                      style={styles.warnBox}
                    >
                      <Text style={styles.warnText}>
                        {isAr ? 'لا تقود أي فريق حالياً. اضغط هنا لإنشاء فريق 5v5 أولاً.' : 'You do not captain a team yet. Tap here to create one first.'}
                      </Text>
                    </Pressable>
                  )
                ) : null}

                {/* Roles */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>
                    {isAr ? 'الرولات (اختر 1–5):' : 'Roles (pick 1–5):'} ({roles.length}/5)
                  </Text>
                  <View style={styles.rolesWrap}>
                    {LFG_ROLES.map((r) => {
                      const active = roles.includes(r);
                      return (
                        <Pressable
                          key={r}
                          onPress={() => toggleRole(r)}
                          style={[
                            styles.chip,
                            active && { borderColor: roleColors[r], backgroundColor: colors.primaryMuted },
                          ]}
                        >
                          <View style={[styles.roleDot, { backgroundColor: roleColors[r] }]} />
                          <Text style={[styles.chipText, active && { color: colors.text }]}>
                            {tx(LFG_ROLE_LABELS[r])}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Rank */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>{isAr ? 'الرتبة الحالية / المطلوبة:' : 'Current / Target Rank:'}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hStrip}>
                    {LFG_RANKS.map((rk) => {
                      const active = rank === rk;
                      return (
                        <Pressable
                          key={rk}
                          onPress={() => setRank(rk)}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {tx(LFG_RANK_LABELS[rk])}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Languages + Min Matches */}
                <View style={styles.filterRow}>
                  <View style={styles.flex}>
                    <Text style={styles.label}>{isAr ? 'لغة التواصل:' : 'Language:'}</Text>
                    <View style={styles.filterRow}>
                      {(['ar', 'en'] as const).map((l) => {
                        const active = languages.includes(l);
                        return (
                          <Pressable
                            key={l}
                            onPress={() => toggleLanguage(l)}
                            style={[styles.chip, active && styles.chipActive]}
                          >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>{l.toUpperCase()}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {kind === 'team_looking_for_player' ? (
                    <View style={styles.flex}>
                      <Text style={styles.label}>{isAr ? 'أقل عدد مباريات:' : 'Min Matches:'}</Text>
                      <TextInput
                        value={minMatches}
                        onChangeText={setMinMatches}
                        keyboardType="number-pad"
                        placeholder="1000"
                        placeholderTextColor={colors.textMuted}
                        style={styles.input}
                      />
                    </View>
                  ) : null}
                </View>

                {/* Note */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>{isAr ? 'ملاحظات (مواعيد اللعب / طريقة التواصل):' : 'Note (schedule / contact):'}</Text>
                  <TextInput
                    value={note}
                    onChangeText={setNote}
                    multiline
                    maxLength={LFG_LIMITS.maxNoteLength}
                    placeholder={isAr ? 'مثال: بلعب يومياً الساعة 9 مساءً بتوقيت القاهرة...' : 'e.g. Playing daily 9PM Cairo time...'}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.textArea]}
                  />
                </View>

                <GradientButton
                  label={busy ? (isAr ? 'جاري النشر...' : 'Publishing...') : isAr ? 'نشر الإعلان (لمدة 7 أيام)' : 'Publish Post (7 Days)'}
                  variant="gold"
                  disabled={busy}
                  onPress={() => void handlePublish()}
                />
              </View>
            </ScrollView>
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
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  gateBox: { gap: spacing.sm },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gateText: { flex: 1, color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  filterRow: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  hStrip: { gap: spacing.xs, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primaryMuted, borderColor: colors.goldHighlight },
  chipText: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  chipTextActive: { color: colors.goldHighlight },
  roleDot: { width: 7, height: 7, borderRadius: 4 },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  postCard: { padding: spacing.lg, gap: spacing.sm },
  postHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kindPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  kindGold: { backgroundColor: colors.goldMuted, borderColor: 'rgba(245,158,11,0.45)' },
  kindPurple: { backgroundColor: colors.primaryMuted, borderColor: colors.glowBorder },
  kindText: { fontSize: 11, fontWeight: fontWeight.black },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  postTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.black, textAlign: 'left' },
  statsStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(9,9,15,0.7)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: fontWeight.bold },
  rolesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    backgroundColor: colors.surfaceAlt,
  },
  rolePillText: { color: colors.text, fontSize: 11, fontWeight: fontWeight.bold },
  minMatchesText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.semibold, textAlign: 'left' },
  noteText: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20, textAlign: 'left' },
  viewTeamBtn: {
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.glowBorder,
  },
  viewTeamText: { color: colors.text, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modalScroll: { flexGrow: 1, justifyContent: 'flex-end' },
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
  fieldGroup: { gap: 6 },
  label: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
  warnBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  warnText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold, textAlign: 'left' },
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
  textArea: { minHeight: 76, textAlignVertical: 'top' },
});
