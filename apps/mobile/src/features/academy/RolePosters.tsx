import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RoleIcon } from '@/components/ui/RoleIcon';
import { ROLES, type Role } from '@/domain/academy/roles';

import { ac, acRadius } from './theme';
import { AcText } from './ui';

export const roleText = (r: Role) => (r.text === 'light' ? ac.surface : ac.ink);

/** Five role posters in a row. */
export function RolePosters() {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {ROLES.map((r) => (
        <Pressable
          key={r.slug}
          onPress={() => router.push(`/academy/roles/${r.slug}` as Href)}
          accessibilityRole="button"
          accessibilityLabel={r.name}
          style={({ pressed }) => [styles.poster, { backgroundColor: r.ink }, pressed && styles.pressed]}
        >
          <View style={styles.art}>
            <RoleIcon role={r.slug} size={104} color={roleText(r)} />
          </View>
          <AcText face="display" size={28} color={roleText(r)}>{r.name}</AcText>
          <AcText size={14} color={roleText(r)}>{r.line}</AcText>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 12 },
  poster: { width: 208, borderRadius: acRadius, paddingHorizontal: 14, paddingBottom: 14 },
  art: { height: 168, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
});
