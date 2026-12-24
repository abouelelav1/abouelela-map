import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ROLES } from '@/domain/academy/roles';
import { RolePosters } from '@/features/academy/RolePosters';
import { ac, acRadius } from '@/features/academy/theme';
import { AcScreen, AcText } from '@/features/academy/ui';

export default function RolesScreen() {
  return (
    <AcScreen title="الأدوار الخمسة" intro="كل دور شغلته مختلفة. اعرف شغلتك قبل ما تختار بطل.">
      <RolePosters />
      <View style={styles.block}>
        <AcText face="display" size={28} header>مين بيكسب على مين</AcText>
        <View style={styles.table}>
          {ROLES.map((r, i) => (
            <Pressable key={r.slug} onPress={() => router.push(`/academy/roles/${r.slug}` as Href)} accessibilityRole="button" style={[styles.row, i > 0 && styles.line]}>
              <AcText face="bold" size={18}>{`${r.name} (${r.names[0]?.name ?? r.latin})`}</AcText>
              <AcText size={15}>{`بيكسب على: ${r.beats}`}</AcText>
              <AcText size={15}>{`بيخسر من: ${r.losesTo}`}</AcText>
            </Pressable>
          ))}
        </View>
      </View>
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  table: { borderWidth: 1, borderColor: ac.line, borderRadius: acRadius, backgroundColor: ac.surface },
  row: { padding: 14 },
  line: { borderTopWidth: 1, borderTopColor: ac.line },
});
