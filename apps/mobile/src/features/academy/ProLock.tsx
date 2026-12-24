import { router, type Href } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ac, acRadius } from './theme';
import { AcButton, AcText } from './ui';

export function ProLock({ text }: { text: string }) {
  return (
    <View style={styles.box}>
      <Lock size={30} color={ac.gold} />
      <AcText color={ac.surface}>{text}</AcText>
      <AcButton label="شوف برو" onPress={() => router.push('/academy/pro' as Href)} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: ac.forest, borderRadius: acRadius, padding: 20, gap: 14, alignItems: 'flex-start' },
});
