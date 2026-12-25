import type { ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { reportError } from '@/lib/sentry';
import { useSettingsStore } from '@/stores/settingsStore';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/**
 * Shown when a screen breaks, instead of closing the app. It uses only plain React Native parts,
 * because fonts, providers or shared components may be what broke.
 */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const isAr = useSettingsStore((s) => s.locale) !== 'en';
  useEffect(() => {
    reportError(error, 'screen');
  }, [error]);
  return (
    <View style={styles.root} accessibilityRole="alert">
      <Text style={styles.title}>{isAr ? 'حصل عطل في الشاشة دي' : 'This screen stopped working'}</Text>
      <Text style={styles.body}>{isAr ? 'جرّب تاني، ولو اتكرر اقفل التطبيق وافتحه.' : 'Try again. If it keeps happening, close the app and reopen it.'}</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.button}>
        <Text style={styles.buttonText}>{isAr ? 'جرّب تاني' : 'Try again'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.bold, textAlign: 'center' },
  body: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.xl, borderWidth: 1, borderColor: colors.gold },
  buttonText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
});
