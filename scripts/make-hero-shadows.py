#!/usr/bin/env python3
"""Shadow pictures for the "guess the hero" game, made from the bundled portraits.

The portraits are close-ups on a painted background, so a flat black cut-out would be a plain disc.
This keeps only the brightest light of each face (eyes, edges, armour) as violet glow on black.
Run again after new hero icons are added:  python3 scripts/make-hero-shadows.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / 'apps/mobile'
SRC, OUT = ROOT / 'assets/game/heroes', ROOT / 'assets/game/shadows'
INDEX = ROOT / 'src/assets/heroShadows.generated.ts'
DARK, GLOW, HOT = np.array([9, 6, 18.0]), np.array([124, 58, 237.0]), np.array([255, 224, 150.0])


def shadow(path: Path) -> Image.Image:
    im = Image.open(path).convert('RGBA')
    alpha = np.asarray(im)[..., 3]
    gray = im.convert('RGB').convert('L')
    g = np.asarray(gray.filter(ImageFilter.GaussianBlur(1.2)), float)
    wide = np.asarray(gray.filter(ImageFilter.GaussianBlur(9)), float)
    detail = g - wide  # what stands out from its surroundings, not large bright areas
    inside = detail[alpha > 200]
    lo, hi, top = np.percentile(inside, [70, 97, 99.5])
    light = np.clip((detail - lo) / max(hi - lo, 1), 0, 1) ** 1.3
    hot = np.clip((detail - hi) / max(top - hi, 1), 0, 1)[..., None]
    y, x = np.mgrid[0:g.shape[0], 0:g.shape[1]]
    r = np.hypot(x - g.shape[1] / 2, y - g.shape[0] / 2) / (g.shape[0] / 2)
    light = (light * np.clip(1.35 - r, 0, 1))[..., None] * 0.95
    rgb = DARK + (GLOW - DARK) * light
    rgb = rgb + (HOT - rgb) * hot * 0.55 * np.clip(1.2 - r, 0, 1)[..., None]
    out = Image.fromarray(np.dstack([rgb, alpha]).clip(0, 255).astype('uint8'), 'RGBA')
    return out


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for f in sorted(SRC.glob('*.webp')):
        shadow(f).save(OUT / f.name, quality=62, method=6)
    ids = sorted(f.stem for f in OUT.glob('*.webp'))
    lines = ''.join(f"  '{i}': require('../../assets/game/shadows/{i}.webp'),\n" for i in ids)
    INDEX.write_text('/** Written by scripts/make-hero-shadows.py. Do not edit. */\nexport const HERO_SHADOWS: Record<string, number> = {\n' + lines + '};\n')
    print(len(list(OUT.glob('*.webp'))), 'shadows')
