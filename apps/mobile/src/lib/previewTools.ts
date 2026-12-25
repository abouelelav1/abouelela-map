import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

/**
 * The owner's review strips (ten stages, ten skins, +1 to +10): on the preview channel, in development and
 * on the web build, which is never published. Hidden in the public release until players can earn a stage.
 */
export const previewToolsAllowed = __DEV__ || Platform.OS === 'web' || Updates.channel === 'preview';
