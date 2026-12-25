#!/usr/bin/env python3
"""Three WebP sheets for the ten evolution stages, from the owner's `moba_pro_profile_evolution` pack.

Sheets, not the pack's 56 pictures: an over-the-air update may hold at most 1000 files.
    python3 scripts/make-evolution-sheets.py D:/APP/moba_pro_profile_evolution

The pack's pictures have no transparency, so the characters get soft edges here to sit on the stage.
Its `armor_chest` pictures show the belt and legs; the chest is cut from `card_full` instead.
Its `weapon` pictures show more leg than weapon, and pieces of the reference sheet's arrows; same cure.
"""
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'apps/mobile/assets/profile_evolution'
# Keep in step with SHEETS in apps/mobile/src/domain/cosmetics/evolution.ts.
CHARACTER, CARD, PART = (280, 372), (168, 280), 160
FEATHER = 30
# Chest on each card: centre x, top y.
CHEST = [(120, 140), (122, 143), (122, 143), (135, 143), (150, 145), (133, 150), (127, 150), (127, 150), (123, 150), (165, 160)]
CHEST_SIZE = 106
# Weapon on each card: left, top, size.
WEAPON = [(15, 250, 80), (8, 262, 72), (0, 262, 112), (0, 290, 110), (118, 70, 128), (0, 272, 120), (0, 270, 128), (0, 275, 122), (0, 300, 112), (22, 215, 150)]


def soften(im: Image.Image) -> Image.Image:
    w, h = im.size
    x = np.minimum(np.arange(w), np.arange(w)[::-1]) / FEATHER
    y = np.minimum(np.arange(h), np.arange(h)[::-1]) / FEATHER
    ease = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
    alpha = np.outer(ease(y), ease(x)) * 255
    out = im.convert('RGB').convert('RGBA')
    out.putalpha(Image.fromarray(alpha.astype('uint8')))
    return out


def main(pack: Path) -> None:
    tiers = sorted(p for p in pack.glob('tier_*') if p.is_dir())
    if len(tiers) != 10:
        sys.exit(f'{pack}: found {len(tiers)} tier folders, expected 10')
    characters = Image.new('RGBA', (CHARACTER[0] * 5, CHARACTER[1] * 2))
    cards = Image.new('RGBA', (CARD[0] * 5, CARD[1] * 2))
    parts = Image.new('RGBA', (PART * 4, PART * 10))
    for k, tier in enumerate(tiers):
        column, row = k % 5, k // 5
        body = soften(Image.open(tier / 'character_showcase.png'))
        characters.paste(body, (column * CHARACTER[0] + (CHARACTER[0] - body.width) // 2, (row + 1) * CHARACTER[1] - body.height))
        card = Image.open(tier / 'card_full.png').convert('RGB')
        cards.paste(card.resize(CARD, Image.LANCZOS), (column * CARD[0], row * CARD[1]))
        cx, top = CHEST[k]
        chest = card.crop((cx - CHEST_SIZE // 2, top, cx + CHEST_SIZE // 2, top + CHEST_SIZE))
        wx, wy, size = WEAPON[k]
        slots = [Image.open(tier / 'parts/helmet_head.png'), chest, card.crop((wx, wy, wx + size, wy + size))]
        wings = tier / 'parts/wings.png'
        if wings.exists():
            slots.append(Image.open(wings))
        for n, part in enumerate(slots):
            part = part.convert('RGB')
            part = part.resize((PART, round(PART * part.height / part.width)), Image.LANCZOS)
            parts.paste(part, (n * PART, k * PART + (PART - part.height) // 2))
    OUT.mkdir(parents=True, exist_ok=True)
    characters.save(OUT / 'characters.webp', quality=88, method=6)
    cards.save(OUT / 'cards.webp', quality=80, method=6)
    parts.save(OUT / 'parts.webp', quality=82, method=6)
    shutil.copyfile(pack / 'manifest.json', OUT / 'manifest.json')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
