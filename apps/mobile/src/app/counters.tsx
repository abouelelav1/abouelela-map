import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { HeroGrid } from '@/components/HeroPicker';
import { BackHeader } from '@/components/layout/BackHeader';
import { GradientBackground } from '@/components/ui/GradientBackground';

/** Step 1 of the counter tool: pick the enemy hero. */
export default function CounterPickerScreen() {
  const { t } = useTranslation();
  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <HeroGrid
          header={<BackHeader title={t('counters.title')} subtitle={t('counters.subtitle')} />}
          searchPlaceholder={t('counters.searchPlaceholder')}
          onSelect={(hero) => router.push({ pathname: '/counters/[heroId]', params: { heroId: hero.id } })}
        />
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
