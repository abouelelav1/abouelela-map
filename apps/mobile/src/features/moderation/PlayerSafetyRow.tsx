import { router } from 'expo-router';
import { Ban } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { MODERATION_ERROR_LABELS } from '@/domain/moderation/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { confirmAction } from '@/lib/confirm';
import { ModerationError } from '@/services/moderation/moderationService';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

import { useSetBlock } from './hooks';
import { ReportButton } from './ReportButton';

/** Report and block, under another player's card. */
export function PlayerSafetyRow({ playerNumber, name }: { playerNumber: number; name: string }) {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const block = useSetBlock();
  const error = block.isError ? MODERATION_ERROR_LABELS[block.error instanceof ModerationError ? block.error.code : 'unknown'] : null;

  const onBlock = async () => {
    if (!userId) {
      router.push('/auth/login');
      return;
    }
    const ok = await confirmAction(
      isAr
        ? `تحظر ${name}؟ مش هتشوفوا كروت أو إعلانات بعض، والمتابعة هتتلغي من الناحيتين.`
        : `Block ${name}? You will not see each other's cards or posts, and follows end on both sides.`,
      { confirm: isAr ? 'حظر' : 'Block', cancel: isAr ? 'إلغاء' : 'Cancel' },
    );
    if (!ok) return;
    block.mutate({ playerNumber, block: true }, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/')) });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ReportButton target={{ type: 'player', playerNumber }} title={name} />
        <Pressable
          onPress={() => void onBlock()}
          disabled={block.isPending}
          accessibilityRole="button"
          accessibilityLabel={isAr ? `حظر ${name}` : `Block ${name}`}
          hitSlop={8}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Ban size={14} color={colors.danger} />
          <Text style={styles.text}>{isAr ? 'حظر' : 'Block'}</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.text}>{error[locale]}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  button: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 32 },
  text: { color: colors.danger, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  pressed: { opacity: 0.7 },
});
