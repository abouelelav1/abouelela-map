import { useCallback, useMemo } from 'react';

import type { EvolutionMix } from '@/domain/cosmetics/evolution';
import { NO_LOOK, playerLook } from '@/domain/cosmetics/look';
import { useAuthSession } from '@/hooks/useAuthSession';
import { previewToolsAllowed } from '@/lib/previewTools';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';
import { usePlayerLookStore } from '@/stores/playerLookStore';

import { useLoadout } from './hooks';

/**
 * How the player looks right now. The Home stage, the profile and the style shop all read this, so a change
 * in one is in the others at once.
 */
export function usePlayerCosmetics() {
  const { userId } = useAuthSession();
  const owner = userId ?? 'guest';
  const { loadout, isPending, hasPreview } = useLoadout();
  const stored = usePlayerLookStore((s) => s.looks[owner]);
  const save = usePlayerLookStore((s) => s.save);
  const setPreview = useCosmeticPreviewStore((s) => s.setPreview);
  // A stage cannot be earned yet, so the public release never shows one.
  const saved = previewToolsAllowed && stored ? stored : NO_LOOK;
  const look = useMemo(() => playerLook(loadout, saved), [loadout, saved]);

  const setMix = useCallback(
    (mix: EvolutionMix | null) => {
      save(owner, { ...saved, mix });
      // The stage is behind a worn skin: lift the skin while the player looks.
      setPreview('skin', null);
    },
    [owner, save, saved, setPreview],
  );
  const setUpgrade = useCallback((upgrade: number) => save(owner, { ...saved, upgrade }), [owner, save, saved]);

  return {
    ...look,
    loadout,
    saved,
    /** 1 to 10, or null for the player's own warrior. */
    activeTier: saved.mix?.look ?? null,
    activeSkinId: loadout.skin?.id ?? null,
    activeBorderId: look.card.avatar_border?.id ?? null,
    activeNameplateId: loadout.nameplate?.id ?? null,
    activeBadgeId: loadout.badge?.id ?? null,
    setMix,
    setUpgrade,
    isPending,
    hasPreview,
  };
}
