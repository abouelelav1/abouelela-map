import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { RoleIcon } from '@/components/ui/RoleIcon';
import { useHeroes } from '@/db';
import { getRole, ROLES, type Role, type RolePlan } from '@/domain/academy/roles';
import { usePremium, usePro } from '@/features/academy/hooks';
import { PremiumState } from '@/features/academy/PremiumState';
import { ProLock } from '@/features/academy/ProLock';
import { roleColor } from '@/features/academy/RolePosters';
import { ac, acRadius } from '@/features/academy/theme';
import { AcButton, AcScreen, AcText } from '@/features/academy/ui';
import { useLocale } from '@/hooks/useLocale';

export default function RoleScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const role = getRole(String(slug ?? ''));
  if (!role) {
    return (
      <AcScreen title="الدور مش موجود">
        <AcButton label="كل الأدوار" onPress={() => router.replace('/academy/roles' as Href)} />
      </AcScreen>
    );
  }
  return <RoleDetail role={role} />;
}

function Points({ title, items, good }: { title: string; items: string[]; good: boolean }) {
  return (
    <View style={styles.block}>
      <AcText face="display" size={26} header>{title}</AcText>
      {items.map((x) => (
        <View key={x} style={styles.point}>
          {good ? <Check size={22} color={ac.gold} /> : <X size={22} color={ac.redDeep} />}
          <AcText style={styles.flex}>{x}</AcText>
        </View>
      ))}
    </View>
  );
}

function Steps({ items }: { items: string[] }) {
  return items.map((x, i) => (
    <View key={x} style={styles.point}>
      <AcText face="bold" color={ac.purpleLight}>{`${i + 1}.`}</AcText>
      <AcText style={styles.flex}>{x}</AcText>
    </View>
  ));
}

function Plan({ slug }: { slug: string }) {
  const plan = usePremium<{ plan: RolePlan }>('role_plan', slug, true);
  if (!plan.data) return <PremiumState failed={plan.isError} onRetry={() => void plan.refetch()} />;
  return plan.data.plan.map((p) => (
    <View key={p.phase} style={styles.block}>
      <AcText face="display" size={22} color={ac.purpleLight}>{p.phase}</AcText>
      <Steps items={p.steps} />
    </View>
  ));
}

function RoleDetail({ role }: { role: Role }) {
  const { locale } = useLocale();
  const { pro } = usePro();
  const heroes = useHeroes({ roles: [role.slug] });
  const color = roleColor(role);
  return (
    <AcScreen
      title={role.name}
      hero={
        <View style={[styles.poster, { borderColor: color }]}>
          <View style={styles.art}>
            <RoleIcon role={role.slug} size={130} color={color} />
          </View>
          <AcText face="display" size={24} color={color}>{role.line}</AcText>
          <AcText>{role.job}</AcText>
          <AcText face="semibold" color={ac.soft}>{`بيكسب على: ${role.beats}`}</AcText>
          <AcText face="semibold" color={ac.soft}>{`بيخسر من: ${role.losesTo}`}</AcText>
        </View>
      }
    >
      {heroes.data?.length ? (
        <View style={styles.block}>
          <AcText face="display" size={26} header>أبطال الدور ده</AcText>
          <View style={styles.wrap}>
            {heroes.data.map((h) => (
              <Pressable key={h.id} onPress={() => router.push(`/hero/${h.id}` as Href)} accessibilityRole="button" style={styles.hero}>
                <AcText face="semibold">{h.name[locale]}</AcText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <Points title="اعمل كده" items={role.dos} good />
      <Points title="ومتعملش كده" items={role.donts} good={false} />
      <View style={styles.block}>
        <AcText face="display" size={26} header>تشتري إيه بالترتيب</AcText>
        <Steps items={role.buy} />
      </View>
      <View style={styles.block}>
        <AcText face="display" size={26} header>اسمه في كل لعبة</AcText>
        {role.names.map((n) => (
          <View key={n.game} style={styles.name}>
            <AcText>{n.game}</AcText>
            <AcText face="bold">{n.name}</AcText>
          </View>
        ))}
      </View>
      <View style={styles.block}>
        <AcText face="display" size={26} header>خطة الجيم كاملة</AcText>
        {pro ? (
          <Plan slug={role.slug} />
        ) : (
          <ProLock text={`تعمل إيه مع ${role.name} في أول الجيم ونصه وآخره، خطوة خطوة. موجودة لمشتركين برو.`} />
        )}
      </View>
      <View style={styles.wrap}>
        {ROLES.filter((r) => r.slug !== role.slug).map((r) => (
          <Pressable key={r.slug} onPress={() => router.replace(`/academy/roles/${r.slug}` as Href)} accessibilityRole="button" style={[styles.hero, { borderColor: roleColor(r) }]}>
            <AcText face="bold" color={roleColor(r)}>{r.name}</AcText>
          </Pressable>
        ))}
      </View>
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  poster: { borderWidth: 1.5, backgroundColor: ac.arena, borderRadius: acRadius, padding: 16, gap: 4 },
  art: { alignItems: 'center', paddingVertical: 10 },
  block: { gap: 10 },
  point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hero: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: acRadius, borderWidth: 1, borderColor: ac.line, backgroundColor: ac.panel },
  name: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: ac.line, paddingVertical: 6 },
});
