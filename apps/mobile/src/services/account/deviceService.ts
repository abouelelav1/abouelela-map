import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getSupabaseClient } from '@/lib/supabase';

const KEY = 'mobapro.device';

/** The phone's own id, which stays after the app is removed and installed again; a kept random one where there is none. */
async function deviceId(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const id = Platform.OS === 'android' ? Application.getAndroidId() : await Application.getIosIdForVendorAsync();
  if (id) return id;
  const kept = await SecureStore.getItemAsync(KEY);
  if (kept) return kept;
  const made = Crypto.randomUUID();
  await SecureStore.setItemAsync(KEY, made);
  return made;
}

/** Only this one-way hash leaves the phone. */
export async function deviceHash(): Promise<string | null> {
  const id = await deviceId();
  return id ? Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `mobapro:${id}`) : null;
}

/** False only when the server says so: a failed check must not stop a real player. */
export async function deviceHasRoom(): Promise<boolean> {
  try {
    const hash = await deviceHash();
    const client = getSupabaseClient();
    if (!hash || !client) return true;
    const { data } = await client.rpc('device_has_room', { p_device: hash });
    return data !== false;
  } catch {
    return true;
  }
}

export async function claimDevice(): Promise<'ok' | 'full'> {
  const hash = await deviceHash();
  const client = getSupabaseClient();
  if (!hash || !client) return 'ok';
  const { data, error } = await client.rpc('claim_device', { p_device: hash });
  if (error) throw new Error(error.message);
  return data === 'full' ? 'full' : 'ok';
}
