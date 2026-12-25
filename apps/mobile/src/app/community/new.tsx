import { POST_BODY_MAX, type PostKind } from '@abouelela/shared';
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
import { cardRatio, timeAgo, type MyPostStatus } from '@/domain/community/rules';
import { errorText, showCommunityError } from '@/features/community/actions';
import { useDeletePost, useMyPosts, useSubmitPost } from '@/features/community/hooks';
import { Pills } from '@/features/community/parts';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { confirmAction } from '@/lib/confirm';
import { showDialog } from '@/lib/dialog';
import { isRTL } from '@/lib/rtl';
import { analytics } from '@/services/analytics';
import { communityImageUrl, pickComic, type PickedImage } from '@/services/community/communityService';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';
import { bodyFont } from '@/theme/typography';

const STATUS: Record<MyPostStatus, { ar: string; en: string; color: string }> = {
  pending: { ar: 'مستني المراجعة', en: 'Waiting for review', color: colors.goldHighlight },
  approved: { ar: 'اتنشر', en: 'Published', color: colors.success },
  rejected: { ar: 'متنشرش', en: 'Not published', color: colors.danger },
  removed: { ar: 'اتشال', en: 'Taken down', color: colors.danger },
};

/** Send a comic or meme for review, and follow the ones already sent. */
export default function NewPostScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const [kind, setKind] = useState<PostKind>('comic');
  const [body, setBody] = useState('');
  const [image, setImage] = useState<PickedImage | null>(null);
  const submit = useSubmitPost();

  if (ready && !userId) return <Redirect href="/auth/login" />;

  const pick = async () => {
    try {
      const picked = await pickComic();
      if (picked) setImage(picked);
    } catch (e) {
      showCommunityError(e, isAr);
    }
  };
  const send = () => {
    if (!image || submit.isPending) return;
    submit.mutate({ kind, body, image }, {
      onSuccess: () => {
        analytics.track({ name: 'community_post_sent', kind });
        setImage(null);
        setBody('');
        showDialog(isAr ? 'وصلنا الكوميكس' : 'We got your comic', isAr ? 'هنراجعه وهيوصلك إشعار أول ما ينزل. حالته ظاهرة تحت في الصفحة دي.' : 'We will review it and notify you when it is live. Its status is at the bottom of this page.');
      },
    });
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'left', 'right', 'bottom']}>
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <BackHeader title={isAr ? 'كوميكس جديد' : 'New comic'} subtitle={isAr ? 'بينزل بعد مراجعة الفريق' : 'Published after our review'} />
            <View style={styles.bleed}>
              <Pills items={[{ key: 'comic', label: isAr ? 'كوميكس' : 'Comic' }, { key: 'meme', label: isAr ? 'ميم' : 'Meme' }]} value={kind} onChange={setKind} label={isAr ? 'النوع' : 'Type'} />
            </View>

            <Pressable onPress={() => void pick()} disabled={submit.isPending} accessibilityRole="button" accessibilityLabel={image ? (isAr ? 'غيّر الصورة' : 'Change picture') : isAr ? 'اختار الصورة' : 'Choose picture'}>
              <ChamferBox corners={tactical.goldEdge} style={styles.picker}>
                {image ? (
                  <>
                    <Image source={{ uri: image.uri }} style={[styles.preview, { aspectRatio: cardRatio(image.width, image.height) }]} contentFit="contain" />
                    <Text style={styles.link}>{isAr ? 'غيّر الصورة' : 'Change picture'}</Text>
                  </>
                ) : (
                  <View style={styles.blank}>
                    <ImagePlus size={34} color={colors.goldHighlight} />
                    <Text style={styles.strong}>{isAr ? 'اختار صورة الكوميكس' : 'Choose your comic'}</Text>
                    <Text style={styles.muted}>{isAr ? 'JPG أو PNG أو WebP، لحد 5 ميجا' : 'JPG, PNG or WebP, up to 5 MB'}</Text>
                  </View>
                )}
              </ChamferBox>
            </Pressable>

            <View style={styles.field}>
              <View style={styles.between}>
                <Text style={styles.strong}>{isAr ? 'الكلام اللي فوق الصورة (اختياري)' : 'Caption (optional)'}</Text>
                <Text numeric style={styles.muted}>{`${body.length} / ${POST_BODY_MAX}`}</Text>
              </View>
              <TextInput
                value={body}
                onChangeText={setBody}
                maxLength={POST_BODY_MAX}
                multiline
                placeholder={isAr ? 'لما تطلب من التانك… #كوميكس' : 'When you ask the tank… #comics'}
                placeholderTextColor={colors.textSecondary}
                accessibilityLabel={isAr ? 'الكلام اللي فوق الصورة' : 'Caption'}
                style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
              />
            </View>

            <ChamferBox style={styles.rules}>
              <Text style={styles.strong}>{isAr ? 'قبل ما تبعت' : 'Before you send'}</Text>
              {(isAr
                ? ['ابعت شغلك إنت، أو حاجة معاك إذن تنشرها.', 'من غير شتيمة أو إهانة لحد أو محتوى غير لائق.', 'من غير أرقام تليفونات أو بيانات ناس.', '3 منشورات في اليوم بالكتير.']
                : ['Send your own work, or something you may publish.', 'No insults, hate or indecent content.', 'No phone numbers or private details.', 'Up to 3 posts a day.']
              ).map((rule) => <Text key={rule} style={styles.muted}>{`•  ${rule}`}</Text>)}
            </ChamferBox>

            {submit.isError ? <Text style={styles.error} accessibilityLiveRegion="polite">{errorText(submit.error, isAr)}</Text> : null}
            {submit.isPending ? <ActivityIndicator color={colors.goldHighlight} /> : null}
            <GradientButton label={submit.isPending ? (isAr ? 'بنرفع الصورة…' : 'Uploading…') : isAr ? 'ابعت للمراجعة' : 'Send for review'} variant="gold" disabled={!image || submit.isPending} onPress={send} />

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
    const ok = await confirmAction(isAr ? 'تمسح المنشور ده بصورته؟ مش هينفع ترجّعه.' : 'Delete this post and its picture? This cannot be undone.', { confirm: isAr ? 'امسح' : 'Delete', cancel: isAr ? 'إلغاء' : 'Cancel' });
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
            <Image source={{ uri: communityImageUrl(p.imagePath) ?? undefined }} style={styles.mineImage} contentFit="cover" />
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
  bleed: { marginHorizontal: -spacing.lg },
  picker: { padding: spacing.md, alignItems: 'center', gap: spacing.sm },
  blank: { minHeight: 170, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  preview: { width: '100%' },
  link: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  strong: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  heading: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'left' },
  error: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left' },
  field: { gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: { minHeight: 92, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.background, color: colors.text, fontSize: fontSize.md, padding: spacing.md, textAlignVertical: 'top', ...bodyFont('400') },
  rules: { padding: spacing.lg, gap: spacing.xs },
  mine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  mineImage: { width: 64, height: 64, borderRadius: 6, backgroundColor: colors.background },
});
