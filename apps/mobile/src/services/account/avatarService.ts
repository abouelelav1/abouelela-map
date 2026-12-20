import * as ImagePicker from 'expo-image-picker';

import {
  AVATAR_BUCKET,
  MAX_AVATAR_BYTES,
  avatarContentType,
  avatarPublicUrl,
  buildAvatarPath,
  isOwnAvatarPath,
} from '@/domain/account/avatar';
import { getSupabaseClient, getSupabaseUrl } from '@/lib/supabase';

export type AvatarError = 'permission' | 'too_large' | 'offline' | 'upload_failed';

export class AvatarFailure extends Error {
  constructor(readonly code: AvatarError) {
    super(code);
    this.name = 'AvatarFailure';
  }
}

export function avatarUrlFor(path: string | null | undefined): string | null {
  return avatarPublicUrl(getSupabaseUrl(), path);
}

/** Opens the gallery with a square crop. Returns null when the player cancels. */
export async function pickAvatar(): Promise<{ uri: string; mimeType?: string | null } | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new AvatarFailure('permission');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.55,
    exif: false,
  });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  return { uri: asset.uri, mimeType: asset.mimeType };
}

/** Uploads a new photo, points the profile at it, then removes the previous file. */
export async function uploadAvatar(userId: string, file: { uri: string; mimeType?: string | null }, previousPath: string | null): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new AvatarFailure('offline');
  let body: ArrayBuffer;
  try {
    body = await (await fetch(file.uri)).arrayBuffer();
  } catch {
    throw new AvatarFailure('upload_failed');
  }
  if (body.byteLength > MAX_AVATAR_BYTES) throw new AvatarFailure('too_large');

  const path = buildAvatarPath(userId, file.mimeType);
  const up = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, { contentType: avatarContentType(file.mimeType), upsert: false });
  if (up.error) throw new AvatarFailure('upload_failed');
  const { error } = await supabase.from('profiles').update({ avatar_url: path }).eq('id', userId);
  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    throw new AvatarFailure('upload_failed');
  }
  if (previousPath && isOwnAvatarPath(userId, previousPath) && previousPath !== path) {
    await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
  }
  return path;
}

export async function removeAvatar(userId: string, previousPath: string | null): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new AvatarFailure('offline');
  const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId);
  if (error) throw new AvatarFailure('upload_failed');
  if (previousPath && isOwnAvatarPath(userId, previousPath)) await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
}
