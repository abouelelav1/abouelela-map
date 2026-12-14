import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

const KEY = 'abouelela.device-id.v1';
let cached: string | null = null;

/**
 * Random per-install identifier used only to de-duplicate offer clicks for guests.
 * It is not linked to the hardware, the account or any advertising id.
 */
export async function getDeviceId(): Promise<string> {
  if (cached) return cached;
  const stored = await AsyncStorage.getItem(KEY).catch(() => null);
  if (stored) return (cached = stored);
  const id = Crypto.randomUUID();
  await AsyncStorage.setItem(KEY, id).catch(() => undefined);
  return (cached = id);
}
