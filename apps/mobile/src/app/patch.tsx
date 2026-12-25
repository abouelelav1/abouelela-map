import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { isPatchFilter } from '@/domain/official/patch';
import { PatchView } from '@/features/patch/PatchView';
import { useLocale } from '@/hooks/useLocale';

/** The latest patch on its own page. */
export default function PatchScreen() {
  const isAr = useLocale().locale === 'ar';
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  return (
    <Screen back title={isAr ? 'الباتش الجديد' : 'New patch'} subtitle={isAr ? 'مين اتقوّى ومين اتضعّف، وإيه اللي اتغير فيه' : 'Who went up, who went down, and what changed'}>
      <PatchView key={kind} initial={isPatchFilter(kind) ? kind : 'all'} />
    </Screen>
  );
}
