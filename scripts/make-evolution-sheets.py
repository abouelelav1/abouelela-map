#!/usr/bin/env python3
"""The ten evolution stages as WebP sheets, from the owner's `moba_pro_profile_evolution` pack.

    python3 scripts/make-evolution-sheets.py D:/APP/moba_pro_profile_evolution

Reads `transparent/base.png` and `transparent/<tier folder>/{armor,helmet,weapon,weapon_back,wings}.png`.
All of them share one 840 x 1020 canvas and one pose, so any stage's piece fits any other's. To change a
piece, replace its PNG (same canvas, transparent background) and run this again; no code changes.
Two stages share a sheet: an over-the-air update may hold at most 1000 files, and one sheet for all
ten would keep every stage in the phone's memory.
"""
import json
import shutil
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'apps/mobile/assets/profile_evolution'
CANVAS = (840, 1020)
LAYERS = ('armor', 'helmet', 'weapon', 'weapon_back', 'wings')
CARD = (168, 280)
WIDTH, GAP = 1180, 3


def pack(pictures: list) -> tuple:
    """Rows of pictures, tallest first. Returns the sheet and each picture's place."""
    places, x, y, row = {}, 0, 0, 0
    for key, im, _ in sorted(pictures, key=lambda p: -p[1].height):
        if x + im.width > WIDTH:
            x, y, row = 0, y + row + GAP, 0
        places[key] = (x, y)
        x, row = x + im.width + GAP, max(row, im.height)
    sheet = Image.new('RGBA', (WIDTH, y + row))
    for key, im, _ in pictures:
        sheet.paste(im, places[key])
    return sheet, places


def main(source: Path) -> None:
    tiers = sorted(p for p in source.glob('tier_*') if p.is_dir())
    if len(tiers) != 10:
        sys.exit(f'{source}: found {len(tiers)} tier folders, expected 10')
    clear = source / 'transparent'
    files = {(0, 'base'): clear / 'base.png'}
    for n, tier in enumerate(tiers, 1):
        for layer in LAYERS:
            path = clear / tier.name / f'{layer}.png'
            if path.exists():
                files[n, layer] = path
            elif layer in ('armor', 'helmet', 'weapon'):
                sys.exit(f'missing {path}')
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.webp'):
        old.unlink()
    index = {'canvas': CANVAS, 'sheets': [], 'layers': {}}
    for s in range(5):
        pictures = []
        for key, path in files.items():
            if key[0] not in ((1, 2, 0) if s == 0 else (2 * s + 1, 2 * s + 2)):
                continue
            im = Image.open(path).convert('RGBA')
            if im.size != CANVAS:
                sys.exit(f'{path}: {im.size}, expected {CANVAS}')
            box = im.getchannel('A').getbbox()
            if box is None:
                sys.exit(f'{path} is empty')
            pictures.append((key, im.crop(box), box))
        sheet, places = pack(pictures)
        sheet.save(OUT / f'layers-{s}.webp', quality=86, alpha_quality=90, method=6)
        index['sheets'].append(sheet.size)
        for key, im, box in pictures:
            index['layers'][f'{key[0]}/{key[1]}'] = {'sheet': s, 'x': places[key][0], 'y': places[key][1], 'width': im.width, 'height': im.height, 'left': box[0], 'top': box[1]}
    index['layers'] = dict(sorted(index['layers'].items(), key=lambda e: (int(e[0].split('/')[0]), e[0])))
    (OUT / 'layers.json').write_text(json.dumps(index, separators=(',', ':')).replace('},"', '},\n"') + '\n')
    cards = Image.new('RGB', (CARD[0] * 5, CARD[1] * 2))
    for k, tier in enumerate(tiers):
        cards.paste(Image.open(tier / 'card_full.png').convert('RGB').resize(CARD, Image.LANCZOS), (k % 5 * CARD[0], k // 5 * CARD[1]))
    cards.save(OUT / 'cards.webp', quality=80, method=6)
    shutil.copyfile(source / 'manifest.json', OUT / 'manifest.json')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
