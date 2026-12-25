import { POST_BODY_MAX } from '@abouelela/shared';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { ErrorState } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { canSendPost, cardRatio, timeAgo, type MyPostStatus } from '@/domain/community/rules';
import { errorText, showCommunityError } from '@/features/community/actions';
import { useDeletePost, useMyPosts, useSubmitPost } from '@/features/community/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { confirmAction } from '@/lib/confirm';
import { showDialog } from '@/lib/dialog';
import { isRTL } from '@/lib/rtl';
import { analytics } from '@/services/analytics';
import { communityImageUrl, pickPostImage, type PickedImage } from '@/services/community/communityService';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';
import { bodyFont } from '@/theme/typography';

const STATUS: Record<MyPostStatus, { ar: string; en: string; color: string }> = {
  pending: { ar: 'مستني المراجعة', en: 'Waiting for review', color: colors.goldHighlight },
  approved: { ar: 'اتنشر', en: 'Published', color: colors.success },
  rejected: { ar: 'متنشرش', en: 'Not published', color: colors.danger },
  removed: { ar: 'اتشال', en: 'Taken down', color: colors.danger },
};

/** Write a post for review, and follow the ones already sent. */
export default function NewPostScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const [body, setBody] = useState('');
  const [image, setImage] = useState<PickedImage | null>(null);
  const submit = useSubmitPost();
  const sendable = canSendPost(body, image !== null);

  if (ready && !userId) return <Redirect href="/auth/login" />;

  const pick = async () => {
    try {
      const picked = await pickPostImage();
      if (picked) setImage(picked);
    } catch (e) {
      showCommunityError(e, isAr);
    }
  };
  const send = () => {
    if (!sendable || submit.isPending) return;
    submit.mutate({ body, image }, {
      onSuccess: () => {
        analytics.track({ name: 'community_post_sent', kind: image ? 'image' : 'text' });
        setImage(null);
        setBody('');
        showDialog(isAr ? 'وصلنا منشورك' : 'We got your post', isAr ? 'هنراجعه وهيوصلك إشعار أول ما ينزل. حالته ظاهرة تحت في الصفحة دي.' : 'We will review it and notify you when it is live. Its status is at the bottom of this page.');
      },
    });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <BackHeader title={isAr ? 'منشور جديد' : 'New post'} subtitle={isAr ? 'بينزل بعد مراجعة الفريق' : 'Published after our review'} />
            <View style={styles.field}>
              <View style={styles.between}>
                <Text style={styles.strong}>{isAr ? 'عايز تقول إيه؟' : 'What do you want to say?'}</Text>
                <Text numeric style={styles.muted}>{`${body.length} / ${POST_BODY_MAX}`}</Text>
              </View>
              <TextInput
                value={body}
                onChangeText={setBody}
                maxLength={POST_BODY_MAX}
                multiline
                placeholder={isAr ? 'رأيك في الباتش، ماتش حلو، سؤال… #MLBB' : 'The patch, a great match, a question… #MLBB'}
                placeholderTextColor={colors.textSecondary}
                accessibilityLabel={isAr ? 'كلام المنشور' : 'Post text'}
                style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
              />
            </View>

            <Pressable onPress={() => void pick()} disabled={submit.isPending} accessibilityRole="button" accessibilityLabel={image ? (isAr ? 'غيّر الصورة' : 'Change picture') : isAr ? 'اختار الصورة' : 'Choose picture'}>
              <ChamferBox corners={tactical.goldEdge} style={styles.picker}>
                {image ? (
                  <>
                    <Image source={{ uri: image.uri }} style={[styles.preview, { aspectRatio: cardRatio(image.width, image.height) }]} contentFit="contain" />
                    <View style={styles.links}>
                      <Text style={styles.link}>{isAr ? 'غيّر الصورة' : 'Change picture'}</Text>
                      <Pressable onPress={() => setImage(null)} hitSlop={10} accessibilityRole="button"><Text style={[styles.link, styles.remove]}>{isAr ? 'شيل الصورة' : 'Remove picture'}</Text></Pressable>
                    </View>
                  </>
                ) : (
                  <View style={styles.blank}>
                    <ImagePlus size={34} color={colors.goldHighlight} />
                    <Text style={styles.strong}>{isAr ? 'ضيف صورة (اختياري)' : 'Add a picture (optional)'}</Text>
                    <Text style={styles.muted}>{isAr ? 'JPG أو PNG أو WebP، لحد 5 ميجا' : 'JPG, PNG or WebP, up to 5 MB'}</Text>
                  </View>
                )}
              </ChamferBox>
            </Pressable>

            <ChamferBox style={styles.rules}>
              <Text style={styles.strong}>{isAr ? 'قبل ما تبعت' : 'Before you send'}</Text>
              {(isAr
                ? ['لو هتحط صورة، تكون بتاعتك أو معاك إذن تنشرها.', 'من غير شتيمة أو إهانة لحد أو محتوى غير لائق.', 'من غير أرقام تليفونات أو بيانات ناس.', '3 منشورات في اليوم بالكتير.']
                : ['Use your own picture, or one you may publish.', 'No insults, hate or indecent content.', 'No phone numbers or private details.', 'Up to 3 posts a day.']
              ).map((rule) => <Text key={rule} style={styles.muted}>{`•  ${rule}`}</Text>)}
            </ChamferBox>

            {submit.isError ? <Text style={styles.error} accessibilityLiveRegion="polite">{errorText(submit.error, isAr)}</Text> : null}
            {submit.isPending ? <ActivityIndicator color={colors.goldHighlight} /> : null}
            <GradientButton label={submit.isPending ? (isAr ? 'بنبعت…' : 'Sending…') : isAr ? 'ابعت للمراجعة' : 'Send for review'} variant="gold" disabled={!sendable || submit.isPending} onPress={send} />

            <MyPosts isAr={isAr} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function MyPosts({ isAr }: { isAr: boolean }) {
  const mine = useMyPosts();
  const remove = useDeletePost();
  const [now] = useState(() => Date.now());
  const onDelete = async (id: string) => {
    const ok = await confirmAction(isAr ? 'تمسح المنشور ده؟ مش هينفع ترجّعه.' : 'Delete this post? This cannot be undone.', { confirm: isAr ? 'امسح' : 'Delete', cancel: isAr ? 'إلغاء' : 'Cancel' });
    if (ok) remove.mutate(id, { onError: (e) => showCommunityError(e, isAr) });
  };
  if (mine.isError) return <ErrorState onRetry={() => void mine.refetch()} />;
  if (!mine.data?.length) return null;
  return (
    <View style={styles.field}>
      <Text style={styles.heading}>{isAr ? 'منشوراتك' : 'Your posts'}</Text>
      {mine.data.map((p) => (
        <Pressable key={p.id} disabled={p.status !== 'approved'} onPress={() => router.push({ pathname: '/community/[id]', params: { id: p.id } })} accessibilityRole={p.status === 'approved' ? 'link' : undefined}>
          <ChamferBox style={styles.mine}>
            {p.imagePath ? <Image source={{ uri: communityImageUrl(p.imagePath) ?? undefined }} style={styles.mineImage} contentFit="cover" /> : null}
            <View style={styles.flex}>
              <Text style={[styles.strong, { color: STATUS[p.status].color }]}>{STATUS[p.status][isAr ? 'ar' : 'en']}</Text>
              {p.note ? <Text style={styles.muted}>{isAr ? `السبب: ${p.note}` : `Reason: ${p.note}`}</Text> : p.body ? <Text style={styles.muted} numberOfLines={1}>{p.body}</Text> : null}
              <Text style={styles.muted}>{timeAgo(p.createdAt, now, isAr)}</Text>
            </View>
            <Pressable onPress={() => void onDelete(p.id)} disabled={remove.isPending} hitSlop={10} accessibilityRole="button" accessibilityLabel={isAr ? 'امسح المنشور' : 'Delete post'}>
              <Trash2 size={18} color={colors.danger} />
            </Pressable>
          </ChamferBox>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  picker: { padding: spacing.md, alignItems: 'center', gap: spacing.sm },
  blank: { minHeight: 110, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  preview: { width: '100%' },
  link: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  links: { flexDirection: 'row', gap: spacing.xl },
  remove: { color: colors.danger },
  strong: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  heading: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  error: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left' },
  field: { gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: { minHeight: 140, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.background, color: colors.text, fontSize: fontSize.md, padding: spacing.md, textAlignVertical: 'top', ...bodyFont('400') },
  rules: { padding: spacing.lg, gap: spacing.xs },
  mine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  mineImage: { width: 64, height: 64, borderRadius: 6, backgroundColor: colors.background },
});
