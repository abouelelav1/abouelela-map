import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FormField } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import {
  MODERATION_ERROR_LABELS,
  REPORT_DETAILS_MAX,
  REPORT_REASON_LABELS,
  REPORT_REASONS,
  type ReportReason,
  type ReportTarget,
} from '@/domain/moderation/rules';
import { useLocale } from '@/hooks/useLocale';
import { ModerationError } from '@/services/moderation/moderationService';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { useReportContent } from './hooks';

/** Report form for a player, an LFG post or a team. Mount it only while it is open. */
export function ReportModal({ target, title, onClose }: { target: ReportTarget; title: string; onClose: () => void }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const report = useReportContent();
  const error = report.isError ? MODERATION_ERROR_LABELS[report.error instanceof ModerationError ? report.error.code : 'unknown'] : null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.sheet}>
            <View style={styles.head}>
              <Text style={styles.title}>{isAr ? `إبلاغ عن ${title}` : `Report ${title}`}</Text>
              <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={isAr ? 'إغلاق' : 'Close'}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            {report.isSuccess ? (
              <>
                <Text style={styles.success}>{isAr ? 'البلاغ وصل، وفريق الإشراف هيراجعه.' : 'Report sent. Our moderators will review it.'}</Text>
                <GradientButton label={isAr ? 'تمام' : 'Done'} onPress={onClose} />
              </>
            ) : (
              <>
                <Text style={styles.muted}>
                  {isAr ? 'اختار السبب. اللاعب مش هيعرف مين اللي بلّغ.' : 'Choose a reason. The player will not know who reported.'}
                </Text>
                {REPORT_REASONS.map((r) => {
                  const selected = reason === r;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setReason(r)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      style={[styles.option, selected && styles.optionSelected]}
                    >
                      <View style={[styles.radio, selected && styles.radioOn]} />
                      <Text style={styles.label}>{REPORT_REASON_LABELS[r][locale]}</Text>
                    </Pressable>
                  );
                })}
                <FormField
                  label={isAr ? 'تفاصيل (اختياري)' : 'Details (optional)'}
                  value={details}
                  onChangeText={setDetails}
                  maxLength={REPORT_DETAILS_MAX}
                  error={error ? error[locale] : null}
                />
                <GradientButton
                  label={isAr ? 'ابعت البلاغ' : 'Send report'}
                  disabled={!reason || report.isPending}
                  onPress={() => {
                    if (reason) report.mutate({ target, reason, details });
                  }}
                />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  scroll: { flexGrow: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.glowBorder,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { flex: 1, color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  label: { color: colors.text, fontSize: fontSize.md },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm },
  success: { color: colors.success, fontSize: fontSize.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 44,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.textSecondary },
  radioOn: { borderColor: colors.primary, backgroundColor: colors.primary },
});
