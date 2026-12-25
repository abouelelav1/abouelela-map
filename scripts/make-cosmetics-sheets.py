#!/usr/bin/env python3
"""Skins, frames, nameplates and badges as two WebP sheets plus an index.

    python3 scripts/make-cosmetics-sheets.py <folder of transparent PNGs>

A file's name is the `art` of its shop item: skin-*.png (640 x 900, feet on one line), border-*.png,
plate-*.png and badge-*.png. Sheets, because an over-the-air update may hold at most 1000 files. Later
packs can skip this and give the item an https `layerAssetUrl` instead.
"""
import json
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'apps/mobile/assets/cosmetics'
GAP = 4


def main(source: Path) -> None:
    files = sorted(source.glob('*.png'))
    if not files:
        sys.exit(f'{source}: no PNG files')
    OUT.mkdir(parents=True, exist_ok=True)
    index = {'sheets': [], 'art': {}}
    for n, (name, picked, width) in enumerate([
        ('skins', [f for f in files if f.stem.startswith('skin-')], 1928),
        ('extras', [f for f in files if not f.stem.startswith('skin-')], 2048),
    ]):
        x = y = row = 0
        places = []
        for f in sorted(picked, key=lambda f: -Image.open(f).height):
            im = Image.open(f).convert('RGBA')
            if x + im.width > width:
                x, y, row = 0, y + row + GAP, 0
            places.append((f.stem, im, x, y))
            x, row = x + im.width + GAP, max(row, im.height)
        sheet = Image.new('RGBA', (width, y + row))
        for stem, im, px, py in places:
            sheet.paste(im, (px, py))
            index['art'][stem] = {'sheet': n, 'x': px, 'y': py, 'width': im.width, 'height': im.height}
        sheet.save(OUT / f'{name}.webp', quality=86, alpha_quality=90, method=6)
        index['sheets'].append(sheet.size)
    index['art'] = dict(sorted(index['art'].items()))
    (OUT / 'index.json').write_text(json.dumps(index, separators=(',', ':')).replace('},"', '},\n"') + '\n')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
