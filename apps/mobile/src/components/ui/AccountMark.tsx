import { BadgeCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { AccountMarkKind } from '@/domain/verification/marks';
import { MARK_LABELS } from '@/domain/verification/marks';
import { useAccountMark } from '@/features/account/useAccountMark';
import { useLocale } from '@/hooks/useLocale';
import { colors } from '@/theme';

/** Blue: verified. Green: verified for this season. */
const MARK_COLORS: Record<AccountMarkKind, string> = { verified: '#2F8CFF', season: colors.success };

export function MarkIcon({ mark, size = 16 }: { mark: AccountMarkKind; size?: number }) {
  const { locale } = useLocale();
  return (
    <View style={styles.mark} accessible accessibilityRole="image" accessibilityLabel={MARK_LABELS[mark][locale === 'ar' ? 'ar' : 'en']}>
      <BadgeCheck size={size} color="#FFFFFF" fill={MARK_COLORS[mark]} strokeWidth={2.2} />
    </View>
  );
}

/** The check beside a player's name. Nothing while it loads, and nothing for a player who is not verified. */
export function AccountMark({ playerNumber, size }: { playerNumber: number | null | undefined; size?: number }) {
  const mark = useAccountMark(playerNumber ?? null);
  return mark ? <MarkIcon mark={mark} size={size} /> : null;
}

const styles = StyleSheet.create({ mark: { flexShrink: 0 } });
