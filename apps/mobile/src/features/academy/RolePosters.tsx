import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RoleIcon } from '@/components/ui/RoleIcon';
import { ROLES, type Role } from '@/domain/academy/roles';

import { roleColors } from '@/theme';

import { ac, acRadius } from './theme';
import { AcText } from './ui';

/** The role's own colour, the same as on the hero pages. */
export const roleColor = (r: Role) => roleColors[r.slug];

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
          style={({ pressed }) => [styles.poster, { borderColor: roleColor(r) }, pressed && styles.pressed]}
        >
          <View style={styles.art}>
            <RoleIcon role={r.slug} size={104} color={roleColor(r)} />
          </View>
          <AcText face="display" size={28} color={ac.text}>{r.name}</AcText>
          <AcText size={14} color={ac.soft}>{r.line}</AcText>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 12 },
  poster: { width: 208, borderWidth: 1.5, backgroundColor: ac.panel, borderRadius: acRadius, paddingHorizontal: 14, paddingBottom: 14 },
  art: { height: 168, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
});
