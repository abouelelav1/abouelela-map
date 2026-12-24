import { normalizeSearchText } from '@abouelela/shared';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { TERMS } from '@/domain/academy/glossary';
import { ac, acFont, acRadius } from '@/features/academy/theme';
import { AcScreen, AcText } from '@/features/academy/ui';
import { isRTL } from '@/lib/rtl';

export default function GlossaryScreen() {
  const [query, setQuery] = useState('');
  const q = normalizeSearchText(query);
  const found = TERMS.filter((t) => normalizeSearchText(`${t.ar} ${t.en} ${t.def}`).includes(q));
  return (
    <AcScreen title="القاموس" intro="كلام اللاعيبة مترجم. اكتب الكلمة بالعربي أو الإنجليزي.">
      <TextInput
        value={query}
        onChangeText={setQuery}
        accessibilityLabel="دوّر على كلمة"
        placeholder="دوّر على كلمة"
        placeholderTextColor={ac.muted}
        style={[styles.input, { textAlign: isRTL() ? 'right' : 'left' }]}
      />
      {found.length ? (
        <View>
          {found.map((t) => (
            <View key={t.en} style={styles.term}>
              <View style={styles.head}>
                <AcText face="display" size={22}>{t.ar}</AcText>
                <AcText face="semibold" size={14} color={ac.muted}>{t.en}</AcText>
              </View>
              <AcText>{t.def}</AcText>
            </View>
          ))}
        </View>
      ) : (
        <AcText color={ac.muted} live>مفيش كلمة بالاسم ده. جرّب تكتبها بالإنجليزي.</AcText>
      )}
    </AcScreen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 2, borderColor: ac.line, borderRadius: acRadius, backgroundColor: ac.surface, paddingHorizontal: 14, fontSize: 16, color: ac.ink, fontFamily: acFont.regular },
  term: { borderTopWidth: 1, borderTopColor: ac.line, paddingVertical: 12 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
});
