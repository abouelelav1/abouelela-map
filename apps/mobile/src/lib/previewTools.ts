import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

import { useSettingsStore } from '@/stores/settingsStore';

/**
 * The owner's review strips (ten stages, ten skins, +1 to +10): on the preview channel, in development and
 * on the web build, which is never published. Hidden in the public release until players can earn a stage.
 */
export const previewToolsAllowed = __DEV__ || Platform.OS === 'web' || Updates.channel === 'preview';

/** The tools show only after the owner turns them on in Settings, so the profile looks as it will for players. */
export const usePreviewTools = (): boolean => useSettingsStore((s) => s.devMode) && previewToolsAllowed;
