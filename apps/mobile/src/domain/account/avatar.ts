/** Profile photos: stored in the public `avatars` bucket under "<user id>/avatar-<n>.<ext>". */
export const AVATAR_BUCKET = 'avatars';
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function avatarExtension(mimeType: string | null | undefined): string {
  return EXT[(mimeType ?? '').toLowerCase()] ?? 'jpg';
}

export function avatarContentType(mimeType: string | null | undefined): string {
  const ext = avatarExtension(mimeType);
  return ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
}

export function buildAvatarPath(userId: string, mimeType: string | null | undefined, now: number = Date.now()): string {
  return `${userId}/avatar-${now.toString(36)}.${avatarExtension(mimeType)}`;
}

/** Same rule as the database check: the path must sit in the player's own folder. */
export function isOwnAvatarPath(userId: string, path: string | null | undefined): boolean {
  if (!path) return false;
  const escaped = userId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}/avatar-[A-Za-z0-9_-]{1,40}\\.(jpg|jpeg|png|webp)$`).test(path);
}

/** Public URL for a stored avatar path, or null. */
export function avatarPublicUrl(supabaseUrl: string | null | undefined, path: string | null | undefined): string | null {
  if (!supabaseUrl || !path) return null;
  return `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${AVATAR_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]!.charAt(0) + parts[1]!.charAt(0)).toUpperCase();
  return name.trim().slice(0, 2).toUpperCase();
}
