import { router } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { useLocale } from '@/hooks/useLocale';
import { isRTL } from '@/lib/rtl';

import { ac, acFont, acRadius } from './theme';

interface AcTextProps {
  children: ReactNode;
  face?: keyof typeof acFont;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
  header?: boolean;
  live?: boolean;
}

export function AcText({ children, face = 'regular', size = 16, color = ac.text, style, header, live }: AcTextProps) {
  const px = face === 'display' ? Math.round(size * 0.88) : size;
  return (
    <Text
      accessibilityRole={header ? 'header' : undefined}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ fontFamily: acFont[face], fontSize: px, lineHeight: Math.round(px * 1.7), color, textAlign: 'left' }, style]}
    >
      {children}
    </Text>
  );
}

interface AcButtonProps {
  label: string;
  onPress: () => void;
  tone?: 'gold' | 'ink' | 'line';
  /** Text and border of the `line` tone. */
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function AcButton({ label, onPress, tone = 'gold', color = ac.text, disabled, style }: AcButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        styles.button,
        tone === 'gold' && { backgroundColor: ac.gold },
        tone === 'ink' && { backgroundColor: ac.purple },
        tone === 'line' && { borderWidth: 2, borderColor: color },
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <AcText face="bold" color={tone === 'gold' ? ac.bg : tone === 'ink' ? ac.text : color} style={styles.center}>
        {label}
      </AcText>
    </Pressable>
  );
}

/** Page with a raised header. `hero` goes inside the header, `children` under it. */
export function AcScreen({ title, intro, hero, children }: { title: string; intro?: string; hero?: ReactNode; children?: ReactNode }) {
  const { locale } = useLocale();
  const Back = isRTL() ? ArrowRight : ArrowLeft;
  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.grow} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.head}>
          <View style={styles.titleRow}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/academy'))}
              accessibilityRole="button"
              accessibilityLabel={locale === 'ar' ? 'رجوع' : 'Back'}
              hitSlop={8}
              style={styles.back}
            >
              <Back size={20} color={ac.text} />
            </Pressable>
            <AcText face="display" size={30} color={ac.text} header style={styles.flex}>
              {title}
            </AcText>
          </View>
          {intro ? <AcText color={ac.soft}>{intro}</AcText> : null}
          {hero}
        </View>
        <View style={styles.body}>
          {locale === 'ar' ? null : (
            <AcText size={14} color={ac.muted}>
              Lessons and guides here are in Egyptian Arabic for now.
            </AcText>
          )}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ac.bg },
  scroll: { flex: 1, backgroundColor: ac.bg },
  grow: { flexGrow: 1, paddingBottom: 48 },
  head: { backgroundColor: ac.panel, borderBottomWidth: 1, borderBottomColor: ac.line, padding: 16, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: acRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: ac.panel2 },
  flex: { flex: 1 },
  body: { padding: 16, gap: 24 },
  button: { minHeight: 48, borderRadius: acRadius, paddingHorizontal: 20, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.55 },
  pressed: { transform: [{ translateY: 1 }], opacity: 0.9 },
  center: { textAlign: 'center' },
});
