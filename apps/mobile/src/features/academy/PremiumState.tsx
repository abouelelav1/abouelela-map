import { View } from 'react-native';

import { ac } from './theme';
import { AcButton, AcText } from './ui';

/** Pro text comes from the server each time, so it needs a connection. */
export function PremiumState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <View style={{ gap: 12 }}>
      <AcText color={ac.muted} live>{failed ? 'محتوى البرو محتاج نت. اتأكد من الاتصال وجرّب تاني.' : 'بيحمّل...'}</AcText>
      {failed ? <AcButton label="جرّب تاني" onPress={onRetry} /> : null}
    </View>
  );
}
