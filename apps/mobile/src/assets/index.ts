import type { ImageSource } from 'expo-image';

import slotsSpec from './asset-slots.json';
import { LOCAL_ASSETS } from './localAssets.generated';

/**
 * Drop-in image slots. Each slot maps an entity id to a fixed path under `assets/images/`
 * (see `asset-slots.json` and the root `ASSETS_NEEDED.md`). Copying a file there makes it show up:
 * `scripts/asset-manifest.cjs` (run by Metro) adds it to `LOCAL_ASSETS`.
 */
export type AssetSlot = keyof typeof slotsSpec.slots;

export type AssetSource = ImageSource | number;

/** Resolution order: bundled local file → remote https URL (admin / Supabase) → none (fallback UI). */
export type ResolvedAsset = { source: AssetSource; origin: 'local' | 'remote' } | null;

/** Slot path without extension, e.g. `assetKey('hero', 'saber')` → `heroes/saber`. */
export function assetKey(slot: AssetSlot, id: string): string {
  return slotsSpec.slots[slot].pattern.replace('{id}', id).toLowerCase();
}

export function localAsset(slot: AssetSlot, id: string | null | undefined): AssetSource | null {
  if (!id) return null;
  return LOCAL_ASSETS[assetKey(slot, id)] ?? null;
}

export function hasLocalAsset(slot: AssetSlot, id: string | null | undefined): boolean {
  return localAsset(slot, id) !== null;
}

function isRemoteUri(uri: string | null | undefined): uri is string {
  return typeof uri === 'string' && /^https?:\/\//i.test(uri);
}

/**
 * Pick the image for an entity. Bundled files win so the app stays complete offline; a remote URL
 * set later from the admin dashboard is used for entities that have no bundled file.
 */
export function resolveAsset(slot: AssetSlot, id: string | null | undefined, remoteUri?: string | null): ResolvedAsset {
  return resolveAssetIn(LOCAL_ASSETS, slot, id, remoteUri);
}

/** Same as `resolveAsset` against an explicit manifest (used by tests). */
export function resolveAssetIn(
  manifest: Readonly<Record<string, AssetSource>>,
  slot: AssetSlot,
  id: string | null | undefined,
  remoteUri?: string | null,
): ResolvedAsset {
  const local = id ? (manifest[assetKey(slot, id)] ?? null) : null;
  if (local !== null) return { source: local, origin: 'local' };
  if (isRemoteUri(remoteUri)) return { source: { uri: remoteUri }, origin: 'remote' };
  return null;
}

/** Every slot with its spec (ratio, size, folder…), e.g. for an in-app diagnostics screen. */
export const ASSET_SLOTS = slotsSpec.slots;

/** Count of bundled files per slot (diagnostics / tests). */
export function bundledAssetCount(slot?: AssetSlot): number {
  const keys = Object.keys(LOCAL_ASSETS);
  if (!slot) return keys.length;
  const folder = slotsSpec.slots[slot].pattern.split('/')[0];
  return keys.filter((k) => k.startsWith(`${folder}/`)).length;
}
