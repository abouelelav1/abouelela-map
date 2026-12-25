// Small pictures of the shop items for the dashboard, cut from the mobile app's artwork (read only).
// Run after the mobile artwork changes: node apps/admin/scripts/make-shop-art.mjs
// Writes public/shop-art/<key>.webp and the list of keys the dashboard may ask for.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const mobile = resolve(here, '../../mobile/assets');
const out = resolve(here, '../public/shop-art');
const list = resolve(here, '../src/features/shop/domain/art.json');
const SIZE = 320;
const GEAR_ROWS = ['helmet', 'armor', 'weapon', 'wings', 'aura', 'frame'];
const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic', 'sssr'];
const FOLDERS = ['borders', 'badges', 'themes', 'profile-banners'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const keys = [];
async function save(key, image) {
  await image.resize(SIZE, SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78, alphaQuality: 80, effort: 6 }).toFile(join(out, `${key}.webp`));
  keys.push(key);
}

const index = JSON.parse(readFileSync(join(mobile, 'cosmetics/index.json'), 'utf8'));
for (const [name, cell] of Object.entries(index.art)) {
  if (name.startsWith('icon-')) continue;
  const sheet = join(mobile, 'cosmetics', `${index.sheets[cell.sheet][0]}.webp`);
  await save(name, sharp(sheet).extract({ left: cell.x, top: cell.y, width: cell.width, height: cell.height }));
}
const gear = join(mobile, 'avatar/gear.webp');
const side = (await sharp(gear).metadata()).width / RARITIES.length;
for (const [row, slot] of GEAR_ROWS.entries())
  for (const [column, rarity] of RARITIES.entries()) await save(`${slot}-${rarity}`, sharp(gear).extract({ left: column * side, top: row * side, width: side, height: side }));
for (const folder of FOLDERS) {
  const dir = join(mobile, 'images', folder);
  if (!existsSync(dir)) continue;
  for (const file of readdirSync(dir)) if (/\.(png|jpe?g|webp)$/.test(file)) await save(file.replace(/\.\w+$/, ''), sharp(join(dir, file)));
}
writeFileSync(list, `${JSON.stringify(keys.sort(), null, 2)}\n`);
console.log(`[shop-art] ${keys.length} pictures`);
