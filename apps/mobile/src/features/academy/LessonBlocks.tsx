import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Block } from '@/domain/academy/lessons';

import { Diagram } from './Diagram';
import { ac, acRadius } from './theme';
import { AcButton, AcText } from './ui';

const LINKS: Record<Extract<Block, { t: 'link' }>['to'], Href> = {
  roles: '/academy/roles' as Href,
  train: '/academy/train' as Href,
  heroes: '/heroes' as Href,
};

export function LessonBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <View style={styles.stack}>
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'p':
            return <AcText key={i} size={17}>{b.x}</AcText>;
          case 'h':
            return <AcText key={i} face="display" size={26} header>{b.x}</AcText>;
          case 'rule':
            return (
              <View key={i} style={styles.rule}>
                <AcText face="bold" size={18} color={ac.bg}>{b.x}</AcText>
              </View>
            );
          case 'list':
            return (
              <View key={i} style={styles.list}>
                {b.items.map((item, n) => (
                  <View key={item} style={styles.item}>
                    <AcText face="bold" size={17} color={ac.purpleLight} style={styles.marker}>{b.ordered ? `${n + 1}.` : '•'}</AcText>
                    <AcText size={17} style={styles.flex}>{item}</AcText>
                  </View>
                ))}
              </View>
            );
          case 'diagram':
            return (
              <View key={i} style={styles.list}>
                <Diagram id={b.id} />
                <AcText size={15} color={ac.muted}>{b.caption}</AcText>
              </View>
            );
          case 'table':
            return (
              <View key={i} style={styles.table}>
                {b.rows.map((row, n) => (
                  <View key={row[0]} style={[styles.tableRow, n > 0 && styles.line]}>
                    <AcText face="bold" size={17}>{row[0]}</AcText>
                    {row.slice(1).map((cell, c) => (
                      <AcText key={c} size={15}>
                        <AcText face="semibold" size={15} color={ac.purpleLight}>{`${b.head[c + 1]}: `}</AcText>
                        {cell}
                      </AcText>
                    ))}
                  </View>
                ))}
              </View>
            );
          case 'link':
            return <AcButton key={i} label={b.label} tone="line" onPress={() => router.push(LINKS[b.to])} />;
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 18 },
  rule: { backgroundColor: ac.gold, borderRadius: acRadius, padding: 18 },
  list: { gap: 10 },
  item: { flexDirection: 'row', gap: 8 },
  marker: { width: 22 },
  flex: { flex: 1 },
  table: { borderWidth: 1, borderColor: ac.line, borderRadius: acRadius, backgroundColor: ac.panel },
  tableRow: { padding: 14, gap: 2 },
  line: { borderTopWidth: 1, borderTopColor: ac.line },
});
