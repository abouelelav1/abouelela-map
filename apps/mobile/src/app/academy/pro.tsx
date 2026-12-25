import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { LESSONS } from '@/domain/academy/lessons';
import { usePro } from '@/features/academy/hooks';
import { ac, acRadius } from '@/features/academy/theme';
import { AcScreen, AcText } from '@/features/academy/ui';

/** What Pro holds. It will be sold through Google Play Billing only, so there are no codes or outside payment here. */
export default function ProScreen() {
  const { pro, until } = usePro();
  const lessons = LESSONS.filter((l) => l.pro);
  return (
    <AcScreen title="البرو" intro="للي بيعرف يلعب وعايز يفهم القرارات اللي بتكسّب الجيم.">
      <View style={styles.block}>
        <AcText face="display" size={28} header>اللي هتاخده</AcText>
        <AcText face="bold" size={18}>{`${lessons.length} دروس متقدمة`}</AcText>
        {lessons.map((l) => (
          <Pressable key={l.slug} onPress={() => router.push(`/academy/learn/${l.slug}` as Href)} accessibilityRole="link" style={styles.link}>
            <AcText style={styles.underline}>{l.title}</AcText>
          </Pressable>
        ))}
        <AcText face="bold" size={18}>خطة جيم لكل دور</AcText>
        <AcText>أول الجيم ونصه وآخره للأدوار الخمسة.</AcText>
      </View>
      <View style={styles.status}>
        <AcText face="display" size={24} color={ac.surface}>{pro ? 'البرو مفتوح عندك' : 'الاشتراك لسه متفتحش'}</AcText>
        <AcText color={ac.mint}>
          {pro
            ? until ? `شغال لحد ${new Date(until).toLocaleDateString('ar-EG-u-nu-latn')}.` : 'كل المحتوى مفتوح ليك.'
            : 'هيبقى من خلال Google Play لما التطبيق ينزل على المتجر.'}
        </AcText>
      </View>
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  link: { minHeight: 44, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline', textDecorationColor: ac.gold },
  status: { backgroundColor: ac.forest, borderRadius: acRadius, padding: 20, gap: 6 },
});
