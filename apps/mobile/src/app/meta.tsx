import { Screen } from '@/components/layout/Screen';
import { KineticHeroShowcase } from '@/features/home/KineticHeroShowcase';

/** The strongest heroes of the week, one at a time, from the official numbers. */
export default function MetaScreen() {
  return (
    <Screen back>
      <KineticHeroShowcase />
    </Screen>
  );
}
