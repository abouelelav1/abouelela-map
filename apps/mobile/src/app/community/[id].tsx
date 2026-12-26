import { COMMENT_MAX } from '@abouelela/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { Flag, Send, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui';
import { AccountMark } from '@/components/ui/AccountMark';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { PlayerAvatar } from '@/components/ui/PlayerAvatar';
import { timeAgo, type CommunityComment } from '@/domain/community/rules';
import { showCommunityError } from '@/features/community/actions';
import { useAddComment, useComments, useCommunityPost, useDeleteComment } from '@/features/community/hooks';
import { RoleTag } from '@/features/community/parts';
import { PostCard } from '@/features/community/PostCard';
import { useViewTracking } from '@/features/community/useViewTracking';
import { ReportModal } from '@/features/moderation/ReportModal';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { confirmAction } from '@/lib/confirm';
import { isRTL } from '@/lib/rtl';
import { isSample } from '@/services/community/samples';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';
import { bodyFont } from '@/theme/typography';

export default function CommunityPostScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const { userId } = useAuthSession();
  const post = useCommunityPost(id);
  const comments = useComments(id);
  const see = useViewTracking();
  const list = comments.data?.pages.flat() ?? [];
  const sample = isSample(id);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/community'));

  useEffect(() => {
    if (post.data) see([post.data]);
  }, [post.data, see]);

  const body = post.isPending ? (
    <SkeletonList count={3} accessibilityLabel={t('common.loading')} />
  ) : post.isError ? (
    <ErrorState onRetry={() => void post.refetch()} />
  ) : !post.data ? (
    <EmptyState icon="image-outline" title={isAr ? 'المنشور ده مبقاش موجود' : 'This post is no longer available'} actionLabel={isAr ? 'ارجع للمجتمع' : 'Back to the community'} onAction={() => router.replace('/community')} />
  ) : null;

  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <FlatList
            data={body ? [] : list}
            keyExtractor={(c) => c.id}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={styles.top}>
                <BackHeader title={isAr ? 'المنشور' : 'Post'} />
                {body ?? (
                  <>
                    <PostCard post={post.data!} full onDeleted={leave} />
                    <Text style={styles.heading}>{isAr ? 'التعليقات' : 'Comments'}</Text>
                    {sample ? <Text style={styles.muted}>{isAr ? 'التعليقات بتشتغل على المنشورات الحقيقية.' : 'Comments work on real posts.'}</Text>
                      : comments.isLoading ? <ActivityIndicator color={colors.goldHighlight} />
                      : comments.isError ? <ErrorState onRetry={() => void comments.refetch()} />
                      : list.length === 0 ? <Text style={styles.muted}>{isAr ? 'لسه مفيش تعليقات. اكتب أول واحد.' : 'No comments yet. Write the first one.'}</Text> : null}
                  </>
                )}
              </View>
            }
            renderItem={({ item }) => <CommentRow comment={item} isAr={isAr} />}
            onEndReached={() => {
              if (comments.hasNextPage && !comments.isFetchingNextPage) void comments.fetchNextPage();
            }}
            ListFooterComponent={comments.isFetchingNextPage ? <ActivityIndicator color={colors.goldHighlight} /> : undefined}
          />
          {body || sample ? null : userId ? <Composer postId={id} isAr={isAr} /> : (
            <View style={styles.bar}>
              <GradientButton label={isAr ? 'سجّل دخول عشان تعلّق' : 'Sign in to comment'} variant="ghost" onPress={() => router.push('/auth/login')} style={styles.flex} />
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function Composer({ postId, isAr }: { postId: string; isAr: boolean }) {
  const [text, setText] = useState('');
  const add = useAddComment(postId);
  const ready = text.trim().length > 0 && !add.isPending;
  const send = () => {
    if (ready) add.mutate(text, { onSuccess: () => setText(''), onError: (e) => showCommunityError(e, isAr) });
  };
  return (
    <View style={styles.bar}>
      <TextInput
        value={text}
        onChangeText={setText}
        maxLength={COMMENT_MAX}
        multiline
        placeholder={isAr ? 'اكتب تعليق محترم…' : 'Write a comment…'}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={isAr ? 'التعليق' : 'Comment'}
        style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
      />
      <Pressable onPress={send} disabled={!ready} accessibilityRole="button" accessibilityLabel={isAr ? 'ابعت' : 'Send'} accessibilityState={{ disabled: !ready }} style={[styles.send, !ready && styles.off]}>
        {add.isPending ? <ActivityIndicator color={tactical.gunmetalDeep} /> : <Send size={20} color={tactical.gunmetalDeep} style={isRTL() ? styles.flip : undefined} />}
      </Pressable>
    </View>
  );
}

function CommentRow({ comment: c, isAr }: { comment: CommunityComment; isAr: boolean }) {
  const { userId } = useAuthSession();
  const remove = useDeleteComment();
  const [reporting, setReporting] = useState(false);
  const [now] = useState(() => Date.now());
  const onCorner = async () => {
    if (!c.mine) {
      if (userId) setReporting(true);
      else router.push('/auth/login');
      return;
    }
    const ok = await confirmAction(isAr ? 'تمسح التعليق ده؟' : 'Delete this comment?', { confirm: isAr ? 'امسح' : 'Delete', cancel: isAr ? 'إلغاء' : 'Cancel' });
    if (ok) remove.mutate(c.id, { onError: (e) => showCommunityError(e, isAr) });
  };
  return (
    <ChamferBox style={styles.comment}>
      <Pressable disabled={c.authorNumber === null} onPress={() => router.push({ pathname: '/player/[number]', params: { number: String(c.authorNumber) } })} accessibilityRole="link" accessibilityLabel={c.authorName}>
        <PlayerAvatar name={c.authorName} path={c.authorAvatar} size={38} />
      </Pressable>
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {c.authorName}
          </Text>
          <AccountMark playerNumber={c.authorNumber} size={14} />
          {c.authorRole === 'player' ? null : <RoleTag role={c.authorRole} />}
          <Text style={styles.time}>{timeAgo(c.createdAt, now, isAr)}</Text>
        </View>
        <Text style={styles.text}>{c.body}</Text>
      </View>
      <Pressable onPress={() => void onCorner()} disabled={remove.isPending} hitSlop={10} accessibilityRole="button" accessibilityLabel={c.mine ? (isAr ? 'امسح التعليق' : 'Delete comment') : isAr ? 'إبلاغ عن التعليق' : 'Report comment'}>
        {c.mine ? <Trash2 size={16} color={colors.danger} /> : <Flag size={16} color={colors.textSecondary} />}
      </Pressable>
      {reporting ? <ReportModal target={{ type: 'community_comment', id: c.id }} title={isAr ? `تعليق ${c.authorName}` : `${c.authorName}'s comment`} onClose={() => setReporting(false)} /> : null}
    </ChamferBox>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxxl },
  top: { gap: spacing.lg, paddingBottom: spacing.sm },
  heading: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.background, color: colors.text, fontSize: fontSize.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, ...(Platform.OS === 'web' ? {} : { textAlignVertical: 'center' as const }), ...bodyFont('400') },
  send: { width: 48, height: 46, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldHighlight },
  off: { opacity: 0.45 },
  flip: { transform: [{ scaleX: -1 }] },
  comment: { flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  time: { color: colors.textSecondary, fontSize: 12 },
  text: { color: colors.text, fontSize: fontSize.md, textAlign: 'left' },
});
