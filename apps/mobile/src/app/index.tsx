import { APP_NAME, DISCLAIMER_EN } from '@abouelela/shared';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

export default function LandingScreen() {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>MLBB COMPANION</Text>
        <Text style={styles.title}>{APP_NAME}</Text>
        <Text style={styles.body}>Heroes, counters, items and drafts — offline-first.</Text>
      </View>
      <Text style={styles.disclaimer}>{DISCLAIMER_EN}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: spacing.xxl,
    gap: spacing.sm,
  },
  eyebrow: { color: colors.gold, fontSize: fontSize.xs, fontWeight: fontWeight.bold, letterSpacing: 2 },
  title: { color: colors.text, fontSize: fontSize.display, fontWeight: fontWeight.black },
  body: { color: colors.textSecondary, fontSize: fontSize.md },
  disclaimer: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
});
