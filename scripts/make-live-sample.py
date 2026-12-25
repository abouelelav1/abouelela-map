"""Draws the sample live skin of the profile's preview box: the bundled pharaoh skin, moving, as a seamless loop.
Usage: python3 scripts/make-live-sample.py   (needs opencv-python-headless and Pillow)"""
import json, math
from pathlib import Path
import cv2, numpy as np
from PIL import Image

APP = Path(__file__).resolve().parent.parent / 'apps/mobile/assets'
W, H, N, MS = 480, 600, 36, 70
GOLD = np.array([255, 190, 70], np.float32)
cell = json.loads((APP / 'cosmetics/index.json').read_text())['art']['skin-pharaoh']
sheet = Image.open(APP / 'cosmetics/skins.webp').convert('RGBA')
skin = sheet.crop((cell['x'], cell['y'], cell['x'] + cell['width'], cell['y'] + cell['height']))
k = 560 / skin.height
skin = skin.resize((round(skin.width * k), 560), Image.LANCZOS)
base = np.zeros((H, W, 4), np.uint8)
x0 = (W - skin.width) // 2
base[H - 575:H - 15, x0:x0 + skin.width] = np.array(skin)
base[..., :3] = (base[..., :3].astype(np.uint16) * base[..., 3:] // 255).astype(np.uint8)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cx, cy = W / 2, H * 0.42
r = np.hypot(xx - cx, (yy - cy) * 0.85)
angle = np.arctan2(yy - cy, xx - cx)
floor = np.exp(-(((xx - cx) / 170) ** 2 + ((yy - (H - 42)) / 26) ** 2))
rng = np.random.default_rng(7)
sparks = [(rng.uniform(40, W - 40), rng.uniform(0, H), rng.integers(1, 3), rng.uniform(1.2, 3.2), rng.uniform(0, 6.28)) for _ in range(46)]
frames = []
for f in range(N):
    t = 2 * math.pi * f / N
    rays = 0.5 + 0.5 * np.cos(angle * 12 + t)
    light = np.exp(-(r / 190) ** 2) * (0.62 + 0.14 * math.sin(t)) + np.exp(-(r / 330) ** 2) * rays * 0.28
    img = np.array([13, 10, 22], np.float32) + light[..., None] * GOLD * 0.62 + floor[..., None] * GOLD * (0.5 + 0.18 * math.sin(t))
    # Breath: a little taller from the feet up; cloth: the edges sway more than the middle.
    lift = (H - 15 - yy) / 560
    side = np.clip(np.abs(xx - cx) / 170, 0, 1) ** 2
    mx = xx + 5 * side * np.sin(t + yy / 60) * np.clip(lift + 0.2, 0, 1)
    my = yy + 5 * np.clip(lift, 0, 1) * math.sin(t)
    body = cv2.remap(base, mx, my, cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0)).astype(np.float32)
    a = body[..., 3:] / 255
    rim = cv2.GaussianBlur(a, (0, 0), 9)[..., None] * (1 - a)
    img = img * (1 - a) + body[..., :3] * (1 + 0.07 * math.sin(t)) + rim * GOLD * (0.42 + 0.22 * math.sin(t))
    glow = np.zeros((H, W), np.float32)
    for x, y, turns, size, p in sparks:
        py = (y - turns * H * f / N) % H
        cv2.circle(glow, (int(x + 12 * math.sin(t + p)), int(py)), max(1, round(size)), 0.5 + 0.5 * math.sin(t * 2 + p), -1, cv2.LINE_AA)
    glow = glow + cv2.GaussianBlur(glow, (0, 0), 4) * 2.2
    frames.append(Image.fromarray(np.clip(img + glow[..., None] * GOLD, 0, 255).astype(np.uint8)))
out = APP / 'live/sample.webp'
frames[0].save(out, save_all=True, append_images=frames[1:], duration=MS, loop=0, quality=58, method=4)
print(out, out.stat().st_size // 1024, 'KB')
