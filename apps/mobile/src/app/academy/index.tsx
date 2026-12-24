import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LESSONS } from '@/domain/academy/lessons';
import { REGIONS, type RegionId } from '@/domain/academy/map';
import { isPassed, nextLesson } from '@/domain/academy/progress';
import { useLessonScores, usePro } from '@/features/academy/hooks';
import { MapBoard } from '@/features/academy/MapBoard';
import { RolePosters } from '@/features/academy/RolePosters';
import { ac, acRadius } from '@/features/academy/theme';
import { TrainingBoard } from '@/features/academy/TrainingBoard';
import { AcButton, AcScreen, AcText } from '@/features/academy/ui';

const SECTIONS: { label: string; href: string }[] = [
  { label: 'الدروس', href: '/academy/learn' },
  { label: 'التدريب', href: '/academy/train' },
  { label: 'خطط متحركة', href: '/academy/plays' },
  { label: 'الأدوار', href: '/academy/roles' },
  { label: 'القاموس', href: '/academy/glossary' },
  { label: 'البرو', href: '/academy/pro' },
];

/** Academy home: the interactive map and the way into every section. */
export default function AcademyHome() {
  const [active, setActive] = useState<RegionId>('mid');
  const region = REGIONS.find((r) => r.id === active);
  const scores = useLessonScores().data ?? {};
  const { pro } = usePro();
  const done = LESSONS.filter((l) => isPassed(scores, l.slug)).length;
  const next = nextLesson(scores, pro);

  return (
    <AcScreen
      title="اتعلم موبايل ليجيند"
      intro="المس أي مكان على الخريطة واعرف بتعمل فيه إيه."
      hero={
        <>
          <MapBoard active={active} onPick={setActive} animate label="خريطة موبا تفاعلية. اختار مكان من الأزرار." />
          <View style={styles.wrap}>
            {REGIONS.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => setActive(r.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: r.id === active }}
                style={[styles.chip, r.id === active && styles.chipOn]}
              >
                <AcText face="semibold" color={r.id === active ? ac.ink : ac.surface}>{r.name}</AcText>
              </Pressable>
            ))}
          </View>
          {region ? (
            <View style={styles.region}>
              <AcText face="display" size={24} color={ac.surface} live>{region.name}</AcText>
              <AcText color={ac.mint}>{region.what}</AcText>
              <AcText face="semibold" color={ac.gold}>{region.tip}</AcText>
            </View>
          ) : null}
        </>
      }
    >
      <View style={styles.wrap}>
        {SECTIONS.map((s) => (
          <Pressable key={s.href} onPress={() => router.push(s.href as Href)} accessibilityRole="button" style={({ pressed }) => [styles.section, pressed && styles.pressed]}>
            <AcText face="display" size={22}>{s.label}</AcText>
          </Pressable>
        ))}
      </View>

      <View style={styles.block}>
        <AcText face="display" size={28} header>{next ? 'درسك الجاي' : 'خلّصت الدروس المتاحة'}</AcText>
        {next ? (
          <>
            <AcText face="display" size={22}>{next.title}</AcText>
            <AcText color={ac.muted}>{next.summary}</AcText>
            <AcButton label={done > 0 ? 'كمّل الدروس' : 'ابدأ أول درس'} onPress={() => router.push(`/academy/learn/${next.slug}` as Href)} />
          </>
        ) : null}
        <AcText color={ac.muted}>{`خلّصت ${done} من ${LESSONS.length} درس.`}</AcText>
      </View>

      <View style={styles.block}>
        <AcText face="display" size={28} header>شوف الخطة بتتحرك</AcText>
        <AcText color={ac.muted}>الجانك وفايت التيرتل واللورد، خطوة خطوة على الخريطة.</AcText>
        <AcButton label="افتح الخطط" tone="ink" onPress={() => router.push('/academy/plays' as Href)} />
      </View>

      <View style={styles.block}>
        <AcText face="display" size={28} header>اختار دورك</AcText>
        <RolePosters />
      </View>

      <View style={styles.block}>
        <AcText face="display" size={28} header>أحسن ناس في الضربة الأخيرة</AcText>
        <TrainingBoard limit={3} />
        <AcButton label="ادخل المنافسة" tone="ink" onPress={() => router.push('/academy/train' as Href)} />
      </View>
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: acRadius, paddingHorizontal: 14, backgroundColor: ac.forest2 },
  chipOn: { backgroundColor: ac.gold },
  region: { minHeight: 150 },
  section: { flexGrow: 1, minWidth: '30%', minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: acRadius, borderWidth: 1, borderColor: ac.line, backgroundColor: ac.surface, paddingHorizontal: 12 },
  pressed: { borderColor: ac.moss, opacity: 0.9 },
  block: { gap: 10 },
});
