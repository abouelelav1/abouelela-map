import { router } from 'expo-router';
import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/AppText';
import type { ReportTarget } from '@/domain/moderation/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

import { ReportModal } from './ReportModal';

/** Opens the report form; guests go to sign-in first. */
export function ReportButton({ target, title }: { target: ReportTarget; title: string }) {
  const { locale } = useLocale();
  const { userId } = useAuthSession();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => (userId ? setOpen(true) : router.push('/auth/login'))}
        accessibilityRole="button"
        accessibilityLabel={locale === 'ar' ? `إبلاغ عن ${title}` : `Report ${title}`}
        hitSlop={8}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Flag size={14} color={colors.textSecondary} />
        <Text style={styles.text}>{locale === 'ar' ? 'إبلاغ' : 'Report'}</Text>
      </Pressable>
      {open ? <ReportModal target={target} title={title} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 32 },
  text: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.7 },
});
