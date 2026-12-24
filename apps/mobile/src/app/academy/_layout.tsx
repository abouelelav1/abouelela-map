import { Lalezar_400Regular } from '@expo-google-fonts/lalezar/400Regular';
import { Vazirmatn_400Regular } from '@expo-google-fonts/vazirmatn/400Regular';
import { Vazirmatn_600SemiBold } from '@expo-google-fonts/vazirmatn/600SemiBold';
import { Vazirmatn_700Bold } from '@expo-google-fonts/vazirmatn/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { View } from 'react-native';

import { ac } from '@/features/academy/theme';

/** The academy keeps its own fonts and colours; they load only when it is opened. */
export default function AcademyLayout() {
  const [loaded, error] = useFonts({ Lalezar_400Regular, Vazirmatn_400Regular, Vazirmatn_600SemiBold, Vazirmatn_700Bold });
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: ac.forest }} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: ac.forest } }} />;
}
