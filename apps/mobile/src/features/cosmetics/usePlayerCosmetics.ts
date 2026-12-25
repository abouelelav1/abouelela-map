import { useCallback, useMemo } from 'react';

import type { EvolutionMix } from '@/domain/cosmetics/evolution';
import { playableLive } from '@/domain/cosmetics/live';
import { NO_LOOK, playerLook, triesGear } from '@/domain/cosmetics/look';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePreviewTools } from '@/lib/previewTools';
import { useCosmeticPreviewStore } from '@/stores/cosmeticPreviewStore';
import { useLiveSkinTrialStore } from '@/stores/liveSkinTrialStore';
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
  // A stage cannot be earned yet, so it shows only with the owner's preview tools on.
  const tools = usePreviewTools();
  const saved = tools && stored ? stored : NO_LOOK;
  const gear = useCosmeticPreviewStore((s) => triesGear(s.preview));
  const look = useMemo(() => (gear ? playerLook({ ...loadout, skin: undefined }, { ...saved, mix: null }) : playerLook(loadout, saved)), [gear, loadout, saved]);

  const setMix = useCallback(
    (mix: EvolutionMix | null) => {
      save(owner, { ...saved, mix });
      // The stage is behind a worn skin: lift the skin while the player looks.
      setPreview('skin', null);
    },
    [owner, save, saved, setPreview],
  );
  const setUpgrade = useCallback((upgrade: number) => save(owner, { ...saved, upgrade }), [owner, save, saved]);

  const picked = useLiveSkinTrialStore((s) => s.source);
  const trial = tools ? picked : null;
  // The moving skin to play: the owner's trial first, then the worn or tried skin's own loop.
  const live = gear ? null : trial ?? (look.kind === 'skin' ? playableLive(look.figure.skin?.previewConfig.liveVideoUrl) : null);

  return {
    ...look,
    live,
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
