import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useLocale } from '@/hooks/useLocale';
import { useDialogStore, type DialogButton } from '@/lib/dialog';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { Text } from './AppText';
import { ChamferBox } from './ChamferBox';
import { GradientButton } from './GradientButton';

/** Draws `showDialog` messages. Mounted once, at the root. */
export function DialogHost() {
  const { locale } = useLocale();
  const current = useDialogStore((s) => s.queue[0]);
  const close = useDialogStore((s) => s.close);
  if (!current) return null;

  const buttons: DialogButton[] = current.buttons.length ? current.buttons : [{ text: locale === 'ar' ? 'تمام' : 'OK' }];
  const cancel = buttons.find((b) => b.style === 'cancel');
  const press = (b: DialogButton) => {
    close();
    b.onPress?.();
  };
  // Back button or a tap outside: the same as Cancel, never the same as the action.
  const dismiss = () => {
    close();
    cancel?.onPress?.();
    current.onDismiss?.();
  };
  const actions = [...buttons.filter((b) => b !== cancel), ...(cancel ? [cancel] : [])];

  return (
    <Modal key={current.id} visible transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityRole="button" accessibilityLabel={locale === 'ar' ? 'قفل' : 'Close'} />
        <ChamferBox corners={tactical.goldEdge} cut={14} style={styles.box}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.text}>
            <Text style={current.message ? styles.title : styles.question} accessibilityRole="header">
              {current.title}
            </Text>
            {current.message ? <Text style={styles.message}>{current.message}</Text> : null}
          </ScrollView>
          <View style={[styles.actions, actions.length === 2 && styles.row]}>
            {actions.map((b) =>
              b.style === 'destructive' ? (
                <Pressable key={b.text} onPress={() => press(b)} accessibilityRole="button" style={({ pressed }) => [styles.danger, actions.length === 2 && styles.flex, pressed && styles.pressed]}>
                  <Text style={styles.dangerText}>{b.text}</Text>
                </Pressable>
              ) : (
                <GradientButton key={b.text} label={b.text} variant={b === cancel ? 'ghost' : 'gold'} onPress={() => press(b)} style={actions.length === 2 ? styles.flex : undefined} />
              ),
            )}
          </View>
        </ChamferBox>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.overlay },
  box: { padding: spacing.xl, gap: spacing.lg, maxHeight: '80%', width: '100%', maxWidth: 460, alignSelf: 'center' },
  scroll: { flexGrow: 0 },
  text: { gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  question: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  message: { color: colors.textSecondary, fontSize: fontSize.md, textAlign: 'left' },
  actions: { gap: spacing.sm },
  row: { flexDirection: 'row' },
  flex: { flex: 1 },
  danger: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, borderWidth: 1.5, borderColor: colors.danger, backgroundColor: colors.dangerMuted },
  dangerText: { color: '#FCA5A5', fontSize: fontSize.sm, fontWeight: fontWeight.black },
  pressed: { opacity: 0.85 },
});
