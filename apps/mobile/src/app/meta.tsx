import { router, type Href } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { GradientButton } from '@/components/ui';
import { KineticHeroShowcase } from '@/features/home/KineticHeroShowcase';
import { useLocale } from '@/hooks/useLocale';

/** The strongest heroes of the week, one at a time, from the official numbers. */
export default function MetaScreen() {
  const isAr = useLocale().locale === 'ar';
  return (
    <Screen back>
      <KineticHeroShowcase />
      <GradientButton label={isAr ? 'شوف ترتيب كل الأبطال' : 'See the full tier list'} variant="ghost" onPress={() => router.push('/tiers' as Href)} />
    </Screen>
  );
}
