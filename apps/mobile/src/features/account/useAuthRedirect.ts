import { router } from 'expo-router';

import { useSettingsStore } from '@/stores/settingsStore';

/** After a successful sign-in / sign-up: leave the auth stack and land on the profile. */
export function finishAuth() {
  useSettingsStore.getState().completeOnboarding();
  router.dismissAll();
  router.replace('/profile');
}
