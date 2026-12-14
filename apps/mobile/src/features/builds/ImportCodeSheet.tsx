import { randomUUID } from 'expo-crypto';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Build } from '@abouelela/shared';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { decodeBuildCode } from '@/domain/builds/share';
import { isRTL } from '@/lib/rtl';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Bottom sheet where a player pastes a friend's build code. Codes are validated, never trusted. */
export function ImportCodeSheet({ visible, onClose, onImported }: { visible: boolean; onClose: () => void; onImported: (build: Build) => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = () => {
    const build = decodeBuildCode(code, randomUUID());
    if (!build) {
      setInvalid(true);
      return;
    }
    setCode('');
    setInvalid(false);
    onImported(build);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={styles.title}>{t('builds.importTitle')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} style={styles.close}>
              <X size={18} color={colors.text} />
            </Pressable>
          </View>
          <Text style={styles.hint}>{t('builds.importHint')}</Text>
          <TextInput
            value={code}
            onChangeText={(v) => {
              setCode(v);
              setInvalid(false);
            }}
            placeholder="AMB1.…"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            multiline
            style={[styles.input, invalid && styles.inputError]}
            accessibilityLabel={t('builds.importTitle')}
          />
          {invalid ? <Text style={styles.error}>{t('builds.importInvalid')}</Text> : null}
          <GradientButton label={t('builds.importAction')} onPress={submit} disabled={!code.trim()} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.glowBorder,
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip },
  hint: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  input: {
    minHeight: 84,
    color: colors.text,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    fontSize: fontSize.sm,
    textAlignVertical: 'top',
    writingDirection: 'ltr',
    textAlign: isRTL() ? 'right' : 'left',
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left' },
});
