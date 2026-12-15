import { StyleSheet } from 'react-native';

import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Shared layout for the Login / Register screens. */
export const authStyles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  card: { padding: spacing.lg, gap: spacing.md },
  forgot: { alignSelf: 'flex-start' },
  link: { color: colors.primaryHover, fontSize: fontSize.sm, fontWeight: fontWeight.bold, fontFamily: 'Cairo_700Bold' },
  success: { color: colors.success, fontSize: fontSize.sm, textAlign: 'left' },
  failure: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left', backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: radius.md, padding: spacing.sm },
  switch: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm },
});
