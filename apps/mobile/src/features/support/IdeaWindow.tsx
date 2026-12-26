import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, type Href } from 'expo-router';
import { ImagePlus, Lightbulb, Palette, Shirt, Square, SquareCheck, X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import { IDEA_LIMITS, ideaTicket, type IdeaError, type IdeaPicture } from '@/domain/support/ideas';
import { IDEA_KINDS, type IdeaKind, type SupportActionError } from '@/domain/support/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { showDialog } from '@/lib/dialog';
import { sendIdea } from '@/services/support/ideaService';
import { SupportActionFailure } from '@/services/support/supportService';
import { useIdeaWindow } from '@/stores/ideaWindowStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, radius, spacing, tactical } from '@/theme';

type Pair = { ar: string; en: string };
const KINDS: Record<IdeaKind, { Icon: typeof Lightbulb; title: Pair; hint: Pair; ask: Pair }> = {
  idea: { Icon: Lightbulb, title: { ar: 'اقتراح', en: 'A suggestion' }, hint: { ar: 'حاجة نضيفها أو نظبطها', en: 'Something to add or fix' }, ask: { ar: 'إيه الفكرة؟ وهتفيدك في إيه؟', en: 'What is the idea, and how would it help you?' } },
  design: { Icon: Palette, title: { ar: 'تصميم من عندك', en: 'Your own design' }, hint: { ar: 'بوردر أو شارة أو شكل شاشة', en: 'A border, a badge or a screen' }, ask: { ar: 'احكيلنا عن التصميم وهيتحط فين.', en: 'Tell us about the design and where it goes.' } },
  skin: { Icon: Shirt, title: { ar: 'سكن باسمك', en: 'A skin with your name' }, hint: { ar: 'تخيّل السكن واكتب عليه اسمك', en: 'Imagine it and put your name on it' }, ask: { ar: 'السكن شكله إيه؟ الألوان، السلاح، الأجنحة...', en: 'What does it look like? Colours, weapon, wings...' } },
};
const FORM_ERRORS: Record<IdeaError, Pair> = {
  text: { ar: `اكتب من ${IDEA_LIMITS.textMin} لـ ${IDEA_LIMITS.textMax} حرف.`, en: `Write ${IDEA_LIMITS.textMin} to ${IDEA_LIMITS.textMax} characters.` },
  name: { ar: `الاسم من ${IDEA_LIMITS.nameMin} لـ ${IDEA_LIMITS.nameMax} حرف.`, en: `The name: ${IDEA_LIMITS.nameMin} to ${IDEA_LIMITS.nameMax} characters.` },
  picture: { ar: 'الصورة لازم تبقى JPG أو PNG أو WebP لحد 5 ميجا.', en: 'The picture must be JPG, PNG or WebP, up to 5 MB.' },
  picture_missing: { ar: 'ضيف صورة التصميم.', en: 'Add a picture of the design.' },
  agree: { ar: 'وافق الأول إن الشغل بتاعك.', en: 'Confirm first that it is your own work.' },
};
const SEND_ERRORS: Partial<Record<SupportActionError, Pair>> = {
  offline: { ar: 'محتاج إنترنت عشان تبعت.', en: 'Sending needs a connection.' },
  open_limit_reached: { ar: 'عندك 5 رسايل لسه مفتوحة. استنى الرد أو اقفل واحدة من "الدعم".', en: 'You have five open messages. Wait for an answer, or close one in Support.' },
  picture_failed: { ar: 'الصورة ماترفعتش. جرّب صورة أصغر، ولحد 5 صور في اليوم.', en: 'The picture could not be uploaded. Try a smaller one; five a day at most.' },
};

/** The pop-up for ideas, designs and skins with the player's name. Mounted once, at the root. */
export function IdeaWindow() {
  const visible = useIdeaWindow((s) => s.visible);
  return visible ? <Window /> : null;
}

function Window() {
  const isAr = useLocale().locale === 'ar';
  const tx = (p: Pair) => (isAr ? p.ar : p.en);
  const { userId } = useAuthSession();
  const queryClient = useQueryClient();
  const { kind: first, auto, close } = useIdeaWindow();
  const [kind, setKind] = useState<IdeaKind | null>(first);
  const [text, setText] = useState('');
  const [skinName, setSkinName] = useState('');
  const [picture, setPicture] = useState<IdeaPicture | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const leave = (never = false) => {
    if (busy) return;
    const { ideaPrompt, setIdeaPrompt } = useSettingsStore.getState();
    setIdeaPrompt({ ...ideaPrompt, closedAt: Date.now(), never: ideaPrompt.never || never });
    close();
  };
  const choose = (next: IdeaKind) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    if (!userId) {
      close();
      router.push('/auth/login');
      return;
    }
    setError(null);
    setKind(next);
  };
  const pick = async () => {
    const allowed = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!allowed.granted) {
      setError(tx({ ar: 'اسمح للتطبيق يوصل للصور الأول.', en: 'Allow photo access first.' }));
      return;
    }
    const chosen = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, exif: false });
    const asset = chosen.canceled ? undefined : chosen.assets[0];
    if (asset) {
      setPicture({ uri: asset.uri, mimeType: asset.mimeType, fileSize: asset.fileSize });
      setError(null);
    }
  };
  const send = async () => {
    if (!kind || !userId) return;
    const checked = ideaTicket({ kind, text, skinName, picture, agreed });
    if (!checked.ok) {
      setError(tx(FORM_ERRORS[checked.error]));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const id = await sendIdea(userId, checked.value, picture);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void queryClient.invalidateQueries({ queryKey: ['support', 'tickets'] });
      const { ideaPrompt, setIdeaPrompt } = useSettingsStore.getState();
      setIdeaPrompt({ ...ideaPrompt, closedAt: Date.now() });
      close();
      showDialog(tx({ ar: 'وصلتنا، شكرًا ليك!', en: 'Got it, thank you!' }), tx({ ar: 'هنراجعها ونرد عليك في "الدعم".', en: 'We will look at it and answer you in Support.' }), [
        { text: tx({ ar: 'تمام', en: 'OK' }), style: 'cancel' },
        { text: tx({ ar: 'شوف رسالتي', en: 'See my message' }), onPress: () => router.push(`/support/${id}` as Href) },
      ]);
    } catch (e) {
      const code = e instanceof SupportActionFailure ? e.code : 'unknown';
      setError(tx(SEND_ERRORS[code] ?? { ar: 'ماتبعتتش. جرّب تاني.', en: 'It was not sent. Try again.' }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => (kind && !first ? setKind(null) : leave())}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.backdrop}>
        {/* Before a kind is chosen a tap outside closes it; later it could lose what was written. */}
        <Pressable style={StyleSheet.absoluteFill} disabled={kind !== null} onPress={() => leave()} accessibilityRole="button" accessibilityLabel={tx({ ar: 'قفل', en: 'Close' })} />
        <ChamferBox corners={tactical.goldEdge} cut={14} style={styles.box}>
          <View style={styles.head}>
            <Text style={styles.title} accessibilityRole="header">{tx(kind ? KINDS[kind].title : { ar: 'عندك فكرة لـ MOBA PRO؟', en: 'Have an idea for MOBA PRO?' })}</Text>
            <Pressable onPress={() => leave()} hitSlop={12} accessibilityRole="button" accessibilityLabel={tx({ ar: 'قفل', en: 'Close' })}>
              <X size={22} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {kind === null ? (
              <>
                <Text style={styles.muted}>{tx({ ar: 'اللي بيعجبنا بننفذه، ولو سكن أو تصميم بنكتب اسمك عليه.', en: 'We build the ones we like, and a skin or a design carries your name.' })}</Text>
                {IDEA_KINDS.map((k) => {
                  const { Icon, title, hint } = KINDS[k];
                  return (
                    <Pressable key={k} onPress={() => choose(k)} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
                      <ChamferBox style={styles.choice}>
                        <View>
                          <Icon size={26} color={colors.goldHighlight} />
                        </View>
                        <View style={styles.flex}>
                          <Text style={styles.choiceTitle}>{tx(title)}</Text>
                          <Text style={styles.muted}>{tx(hint)}</Text>
                        </View>
                      </ChamferBox>
                    </Pressable>
                  );
                })}
                {auto ? (
                  <Pressable onPress={() => leave(true)} accessibilityRole="button" style={styles.never}>
                    <Text style={styles.neverText}>{tx({ ar: 'ماتظهرش تاني', en: 'Do not show again' })}</Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <>
                {kind === 'skin' ? (
                  <View>
                    <Text style={styles.label}>{tx({ ar: 'الاسم اللي يتكتب على السكن', en: 'The name on the skin' })}</Text>
                    <TextInput value={skinName} onChangeText={setSkinName} maxLength={IDEA_LIMITS.nameMax} editable={!busy} accessibilityLabel={tx({ ar: 'الاسم على السكن', en: 'Name on the skin' })} style={styles.input} />
                  </View>
                ) : null}
                <View>
                  <Text style={styles.label}>{tx(KINDS[kind].ask)}</Text>
                  <TextInput value={text} onChangeText={setText} multiline maxLength={IDEA_LIMITS.textMax} editable={!busy} accessibilityLabel={tx(KINDS[kind].ask)} style={[styles.input, styles.area]} />
                </View>
                <Pressable onPress={() => void pick()} disabled={busy} accessibilityRole="button" style={styles.picture}>
                  {picture ? <Image source={{ uri: picture.uri }} style={styles.preview} contentFit="contain" accessible={false} /> : <ImagePlus size={24} color={colors.goldHighlight} />}
                  <Text style={styles.pictureText}>{tx(picture ? { ar: 'غيّر الصورة', en: 'Change the picture' } : kind === 'design' ? { ar: 'ضيف صورة التصميم', en: 'Add the design' } : { ar: 'ضيف صورة (اختياري)', en: 'Add a picture (optional)' })}</Text>
                </Pressable>
                {kind === 'idea' ? null : (
                  <Pressable onPress={() => setAgreed((v) => !v)} disabled={busy} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} style={styles.agree}>
                    {agreed ? <SquareCheck size={22} color={colors.goldHighlight} /> : <Square size={22} color={colors.textSecondary} />}
                    <Text style={[styles.muted, styles.flex]}>{tx({ ar: 'الشغل ده بتاعي ومش منقول من حد، وموافق إن MOBA PRO يستخدمه ويعدّل فيه. مفيش وعد إن كل فكرة هتتنفذ.', en: 'This is my own work, not copied, and MOBA PRO may use and change it. Not every idea will be made.' })}</Text>
                  </Pressable>
                )}
                {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
                <GradientButton label={busy ? tx({ ar: 'بنبعت...', en: 'Sending...' }) : tx({ ar: 'ابعت', en: 'Send' })} onPress={() => void send()} disabled={busy} />
              </>
            )}
          </ScrollView>
        </ChamferBox>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: 'rgba(4,4,8,0.82)' },
  box: { maxHeight: '88%', padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1, color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  scroll: { flexGrow: 0 },
  body: { gap: spacing.md },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  choiceTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  never: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  neverText: { color: colors.textSecondary, fontSize: fontSize.sm },
  label: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, marginBottom: 6, textAlign: 'left' },
  input: { minHeight: 46, color: colors.text, fontSize: fontSize.md, backgroundColor: colors.background, borderWidth: 1, borderColor: tactical.steel, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  area: { minHeight: 110, textAlignVertical: 'top' },
  picture: { minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 6, padding: spacing.md, borderWidth: 1, borderStyle: 'dashed', borderColor: tactical.steelLight, borderRadius: radius.sm },
  preview: { width: '100%', height: 150 },
  pictureText: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold },
  agree: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  error: { color: colors.danger, fontSize: fontSize.sm, fontWeight: fontWeight.semibold, textAlign: 'left' },
});
