import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { fetchEvidenceUrl } from '@/services/tournaments/tournamentService';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

/** Full-screen screenshot of a result or dispute. */
export function EvidenceViewer({ path, isAr, onClose }: { path: string | null; isAr: boolean; onClose: () => void }) {
  const [broken, setBroken] = useState<string | null>(null);
  const url = useQuery({
    queryKey: ['tournaments', 'evidence', path],
    enabled: Boolean(path),
    queryFn: () => fetchEvidenceUrl(path ?? ''),
    // Links live for 10 minutes; ask for a new one before that.
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    retry: 1,
  });
  const failed = url.isError || (Boolean(url.data) && broken === url.data);

  return (
    <Modal visible={path !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.root}>
          <View style={styles.head}>
            <Text style={styles.title}>{isAr ? 'صورة الإثبات' : 'Screenshot evidence'}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={isAr ? 'إغلاق' : 'Close'}>
              <X size={24} color={colors.text} />
            </Pressable>
          </View>
          {failed ? (
            <ErrorState
              onRetry={() => {
                setBroken(null);
                void url.refetch();
              }}
            />
          ) : url.data ? (
            <Image
              source={{ uri: url.data }}
              style={styles.image}
              contentFit="contain"
              accessibilityLabel={isAr ? 'صورة نتيجة الماتش' : 'Match result screenshot'}
              onError={() => setBroken(url.data)}
            />
          ) : (
            <ActivityIndicator size="large" color={colors.goldHighlight} />
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5,5,10,0.96)' },
  root: { flex: 1, padding: spacing.lg, gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black },
  image: { flex: 1, width: '100%' },
});
