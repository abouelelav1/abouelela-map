import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { GradientBackground } from '@/components/ui/GradientBackground';

import { colors, fontSize, fontWeight, spacing } from '@/theme';
import { Text } from '@/components/ui/AppText';

interface ScreenProps {
  /** Shows a back button beside the title: for every screen that is not in the bottom bar. */
  back?: boolean;
  title?: string;
  subtitle?: string;
  /** Rendered at the end (trailing edge) of the title row. */
  headerAccessory?: ReactNode;
  children: ReactNode;
  /** Wrap content in a ScrollView (default). Use `false` for screens that own a FlatList. */
  scroll?: boolean;
  contentStyle?: ViewStyle;
}

export function Screen({ back, title, subtitle, headerAccessory, children, scroll = true, contentStyle }: ScreenProps) {
  const header =
    back ? (
      <BackHeader title={title} subtitle={subtitle} accessory={headerAccessory} />
    ) : title || headerAccessory ? (
      <View style={styles.header}>
        <View style={styles.headerText}>
          {title ? (
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {headerAccessory}
      </View>
    ) : null;

  return (
    <GradientBackground>
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, contentStyle]}>
          {header ? <View style={styles.staticHeader}>{header}</View> : null}
          {children}
        </View>
      )}
    </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.lg },
  staticHeader: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, gap: spacing.xs },
  title: { color: colors.text, fontSize: fontSize.xxl, fontWeight: fontWeight.black, textAlign: 'left', letterSpacing: 0.3 },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
});
