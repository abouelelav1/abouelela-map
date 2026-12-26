import { formatCount, type CommunityPost } from '@abouelela/shared';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Eye, Flag, Forward, MessageCircle, ThumbsUp, Trash2, type LucideIcon } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { communitySampleArt } from '@/assets/uiArt';
import { shareLink } from '@/domain/share/links';
import { AccountMark } from '@/components/ui/AccountMark';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { cardRatio, splitHashtags, timeAgo } from '@/domain/community/rules';
import { ReportModal } from '@/features/moderation/ReportModal';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { keepLtr } from '@/lib/bidi';
import { confirmAction } from '@/lib/confirm';
import { communityImageUrl, trackPosts } from '@/services/community/communityService';
import { isSample } from '@/services/community/samples';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { showCommunityError, showSampleNote } from './actions';
import { useDeletePost, useToggleLike } from './hooks';
import { RoleTag, SampleTag } from './parts';

/** One post: words, a picture, or both. `full` is the post's own page: the whole picture and no link to itself. */
export const PostCard = memo(function PostCard({ post, full = false, onDeleted }: { post: CommunityPost; full?: boolean; onDeleted?: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const like = useToggleLike();
  const remove = useDeletePost();
  const [reporting, setReporting] = useState(false);
  const [broken, setBroken] = useState(false);
  const [now] = useState(() => Date.now());
  const sample = isSample(post.id);
  const { author } = post;
  const art = post.imagePath ? communitySampleArt[post.imagePath] : undefined;
  const uri = sample || !post.imagePath ? null : communityImageUrl(post.imagePath);
  const kind = isAr ? 'منشور' : 'Post';
  const width = post.imageWidth ?? 2;
  const height = post.imageHeight ?? 1;

  /** Runs for signed-in players on a real post; explains itself otherwise. */
  const guard = (fn: () => void) => () => {
    if (sample) showSampleNote(isAr);
    else if (!userId) router.push('/auth/login');
    else fn();
  };
  const open = () => router.push({ pathname: '/community/[id]', params: { id: post.id } });
  const onLike = guard(() => {
    if (like.isPending) return;
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    like.mutate({ id: post.id, like: !post.liked }, { onError: (e) => showCommunityError(e, isAr) });
  });
  const onShare = async () => {
    if (sample) return showSampleNote(isAr);
    try {
      const text = post.body ? `${post.body}\n` : '';
      const res = await Share.share({ message: `${text}${isAr ? `${kind} من ${author.name} على MOBA PRO` : `${kind} by ${author.name} on MOBA PRO`}\n${shareLink('post', post.id)}` });
      if (userId && res.action === Share.sharedAction) await trackPosts([post.id], 'share');
    } catch {
      // Closing the share sheet, or an uncounted share, needs no message.
    }
  };
  const onDelete = async () => {
    const ok = await confirmAction(isAr ? 'تمسح المنشور ده وتعليقاته؟ مش هينفع ترجّعه.' : 'Delete this post and its comments? This cannot be undone.', { confirm: isAr ? 'امسح' : 'Delete', cancel: isAr ? 'إلغاء' : 'Cancel' });
    if (ok) remove.mutate(post.id, { onSuccess: onDeleted, onError: (e) => showCommunityError(e, isAr) });
  };

  const picture = !post.imagePath ? null : broken || (!art && !uri) ? (
    <View style={[styles.broken, { aspectRatio: 2 }]}>
      <Text style={styles.meta}>{isAr ? 'الصورة مش متاحة' : 'Picture unavailable'}</Text>
    </View>
  ) : (
    <Image
      source={art ?? { uri: uri! }}
      style={[styles.image, { aspectRatio: full ? width / height : cardRatio(width, height) }]}
      contentFit="cover"
      contentPosition="top"
      transition={180}
      recyclingKey={post.id}
      onError={() => setBroken(true)}
      accessibilityLabel={post.body ? `${kind}: ${post.body}` : kind}
    />
  );

  return (
    <ChamferBox corners={tactical.goldEdge} cut={14} style={styles.card}>
      <View style={styles.head}>
        <Pressable
          disabled={author.playerNumber === null}
          onPress={() => router.push({ pathname: '/player/[number]', params: { number: String(author.playerNumber) } })}
          accessibilityRole={author.playerNumber === null ? undefined : 'link'}
          accessibilityLabel={author.name}
          style={styles.author}
        >
          <PlayerAvatar name={author.name} path={author.avatarPath} size={46} ring={[tactical.goldBright, colors.gold, '#B45309']} />
          <View style={styles.flex}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {author.name}
              </Text>
              <AccountMark playerNumber={author.playerNumber} />
              <RoleTag role={author.role} />
            </View>
            <View style={styles.nameRow}>
              <Text style={styles.meta}>{timeAgo(post.publishedAt, now, isAr)}</Text>
              {sample ? <SampleTag /> : null}
            </View>
          </View>
        </Pressable>
        {sample ? null : (
          <Pressable
            onPress={post.mine ? () => void onDelete() : guard(() => setReporting(true))}
            disabled={remove.isPending}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={post.mine ? (isAr ? 'امسح المنشور' : 'Delete post') : isAr ? 'إبلاغ عن المنشور' : 'Report post'}
            style={styles.corner}
          >
            {post.mine ? <Trash2 size={17} color={colors.danger} /> : <Flag size={17} color={colors.textSecondary} />}
          </Pressable>
        )}
      </View>

      {post.body ? (
        <Pressable onPress={open} disabled={full} accessibilityRole={full ? undefined : 'button'}>
          <Text style={styles.body} numberOfLines={full ? undefined : picture ? 4 : 8}>
            {splitHashtags(post.body).map((part, i) => (part.tag ? <Text key={i} style={styles.hashtag}>{part.text}</Text> : part.text))}
          </Text>
        </Pressable>
      ) : null}

      {!picture ? null : full ? <View style={styles.frame}>{picture}</View> : (
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={isAr ? 'افتح المنشور' : 'Open post'} style={styles.frame}>
          {picture}
        </Pressable>
      )}

      <View style={styles.reach}>
        <Eye size={14} color={colors.textSecondary} />
        <Text style={styles.meta}>
          {isAr ? `${keepLtr(formatCount(post.views))} مشاهدة  •  ${keepLtr(formatCount(post.likes + post.comments + post.shares))} تفاعل` : `${formatCount(post.views)} views  •  ${formatCount(post.likes + post.comments + post.shares)} reactions`}
        </Text>
      </View>
      <View style={styles.actions}>
        <Action icon={ThumbsUp} on={post.liked} count={post.likes} label={isAr ? 'إعجاب' : 'Like'} onPress={onLike} />
        <Action icon={MessageCircle} count={post.comments} label={isAr ? 'تعليق' : 'Comment'} onPress={full ? undefined : open} />
        <Action icon={Forward} count={post.shares} label={isAr ? 'مشاركة' : 'Share'} onPress={() => void onShare()} />
      </View>
      {reporting ? <ReportModal target={{ type: 'community_post', id: post.id }} title={isAr ? `منشور ${author.name}` : `${author.name}'s post`} onClose={() => setReporting(false)} /> : null}
    </ChamferBox>
  );
});

function Action({ icon: Icon, label, count, on = false, onPress }: { icon: LucideIcon; label: string; count: number; on?: boolean; onPress?: () => void }) {
  const color = on ? colors.goldHighlight : colors.textSecondary;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={`${label}، ${count}`} accessibilityState={{ selected: on }} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <Icon size={20} color={color} fill={on ? colors.goldMuted : 'none'} />
      <Text style={[styles.actionText, { color }]} numberOfLines={1}>
        {count > 0 ? `${keepLtr(formatCount(count))} ${label}` : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  meta: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  corner: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  body: { color: colors.text, fontSize: fontSize.md, lineHeight: 26, textAlign: 'left' },
  hashtag: { color: '#60A5FA', fontWeight: fontWeight.bold },
  frame: { borderWidth: 2, borderColor: '#E8D5A3', borderRadius: 8, overflow: 'hidden', backgroundColor: colors.background },
  image: { width: '100%' },
  broken: { alignItems: 'center', justifyContent: 'center' },
  reach: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, marginBottom: -spacing.sm },
  action: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  actionText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, flexShrink: 1 },
  pressed: { opacity: 0.7 },
});
