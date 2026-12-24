import { ActivityIndicator, View } from 'react-native';

import { GradientButton } from '@/components/ui/GradientButton';
import { Text } from '@/components/ui/AppText';
import { colors, fontSize, spacing } from '@/theme';

interface VerificationPendingProps {
  isAr: boolean;
  failed: boolean;
  onRetry: () => void;
}

/** Shown while the account's verification is unknown, so a verified player is never told to verify again. */
export function VerificationPending({ isAr, failed, onRetry }: VerificationPendingProps) {
  if (!failed) return <ActivityIndicator color={colors.goldHighlight} />;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={{ color: colors.textSecondary, fontSize: fontSize.xs, textAlign: 'left' }}>
        {isAr ? 'مش قادرين نتأكد من توثيق حسابك دلوقتي. راجع النت وجرّب تاني.' : 'We could not check your verification. Check your connection and try again.'}
      </Text>
      <GradientButton label={isAr ? 'إعادة المحاولة' : 'Try again'} variant="ghost" onPress={onRetry} />
    </View>
  );
}
