// Copies the original brand emblem from the mobile app into the admin's public folder, so both
// apps always show the same artwork (the mobile app's assets/images is the single source).
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, '../../mobile/assets/images/app-icon.jpg');
const target = resolve(here, '../public/brand/app-icon.jpg');

if (!existsSync(source)) {
  console.error(`[sync-brand] missing ${source}`);
  process.exit(1);
}
mkdirSync(dirname(target), { recursive: true });
const stale = !existsSync(target) || statSync(target).size !== statSync(source).size || statSync(target).mtimeMs < statSync(source).mtimeMs;
if (stale) {
  copyFileSync(source, target);
  console.log('[sync-brand] public/brand/app-icon.jpg updated');
}
