import { router, type Href } from 'expo-router';
import { BadgeCheck, Globe, Shield, Swords, Trash2 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { LFG_RANK_LABELS, LFG_ROLE_LABELS, type LfgPostItem } from '@/domain/lfg/rules';
import { ReportButton } from '@/features/moderation/ReportButton';
import { colors, roleColors } from '@/theme';
import { styles } from './styles';
import type { LfgController } from './useLfg';

/** One recruiting post. */
export function LfgPostCard({ c, post, index }: { c: LfgController; post: LfgPostItem; index: number }) {
  const { isAr, tx, userId, busy, handleClosePost } = c;
  const isTeamPost = post.kind === 'team_looking_for_player';
  const isMine = post.userId === userId;

  return (
    <Animated.View entering={FadeInDown.delay(index * 40).duration(240)}>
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
          ) : (
            <ReportButton target={{ type: 'lfg_post', id: post.id }} title={isAr ? 'الإعلان' : 'this post'} />
          )}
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
              {post.totalMatches.toLocaleString('en-US')} {isAr ? 'مباراة' : 'matches'}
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
              ? `الحد الأدنى المطلوب: ${post.minTotalMatches.toLocaleString('en-US')} مباراة`
              : `Minimum required: ${post.minTotalMatches.toLocaleString('en-US')} matches`}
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
        {!isMine && post.authorNumber !== null ? (
          <Pressable onPress={() => router.push(`/player/${post.authorNumber}` as Href)} accessibilityRole="button" style={styles.viewTeamBtn}>
            <Text style={styles.viewTeamText}>{isAr ? `كارت ${post.authorName}` : `${post.authorName}'s card`}</Text>
          </Pressable>
        ) : null}
      </GradientCard>
    </Animated.View>
  );
}
