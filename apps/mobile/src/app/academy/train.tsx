import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { ac } from '@/features/academy/theme';
import { Trainer } from '@/features/academy/Trainer';
import { TrainingBoard } from '@/features/academy/TrainingBoard';
import { AcButton, AcScreen, AcText } from '@/features/academy/ui';

export default function TrainScreen() {
  return (
    <AcScreen title="تدريب الضربة الأخيرة" intro="اضرب الجندي في اللحظة الصح وخد ذهبه. كل ضربة صح ورا التانية بتزوّد المكافأة.">
      <Trainer />
      <View style={{ gap: 10 }}>
        <AcText face="display" size={28} header>ترتيب آخر 7 أيام</AcText>
        <TrainingBoard />
        <AcText color={ac.muted}>لو ضربت بدري هتنقّص دم الجندي من غير ما تاخد ذهب.</AcText>
        <AcButton label="شرح الضربة الأخيرة" tone="line" onPress={() => router.push('/academy/learn/last-hit' as Href)} />
      </View>
    </AcScreen>
  );
}
