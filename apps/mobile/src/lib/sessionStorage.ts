import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';

import { createChunkedStorage, type KeyValueStore } from './chunkedStorage';

/** Encrypted by the Android Keystore. Loaded only when the installed app contains the native part. */
const secure: KeyValueStore = {
  getItem: async (key) => (await import('expo-secure-store')).getItemAsync(key),
  setItem: async (key, value) => (await import('expo-secure-store')).setItemAsync(key, value),
  removeItem: async (key) => (await import('expo-secure-store')).deleteItemAsync(key),
};

/**
 * Where the login session is kept on the phone. Installed versions built before 1.1.0 (6) have no
 * SecureStore and keep using AsyncStorage until the player installs the next build.
 */
export const sessionStorage: KeyValueStore = requireOptionalNativeModule('ExpoSecureStore') ? createChunkedStorage(secure, AsyncStorage) : AsyncStorage;
