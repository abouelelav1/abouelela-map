import { Stack } from 'expo-router';

import { ac } from '@/features/academy/theme';

export default function AcademyLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: ac.bg } }} />;
}
