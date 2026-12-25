import { router } from 'expo-router';

import { Screen } from '@/components/layout/Screen';
import { EmptyState } from '@/components/ui';
import { useLocale } from '@/hooks/useLocale';

/** A link that leads nowhere: say so in the player's language and take him Home. */
export default function NotFoundScreen() {
  const isAr = useLocale().locale === 'ar';
  return (
    <Screen back>
      <EmptyState
        icon="compass-outline"
        title={isAr ? 'الصفحة دي مش موجودة' : 'This page does not exist'}
        message={isAr ? 'يمكن اللينك قديم أو اتغير مكانه.' : 'The link may be old, or the page has moved.'}
        actionLabel={isAr ? 'ارجع للرئيسية' : 'Back to Home'}
        onAction={() => router.replace('/')}
      />
    </Screen>
  );
}
