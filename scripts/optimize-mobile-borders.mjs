// Compresses heavy ~1MB PNG avatar borders in apps/mobile/assets/borders/ to lightweight WebP
import { readdirSync, statSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import sharp from 'sharp';

const bordersDir = join(process.cwd(), 'apps/mobile/assets/borders');
const backupDir = join(process.cwd(), 'raw-mlbb-assets/borders-backup');
mkdirSync(backupDir, { recursive: true });

for (const file of readdirSync(bordersDir)) {
  if (!file.endsWith('.png')) continue;
  const src = join(bordersDir, file);
  const beforeKB = Math.round(statSync(src).size / 1024);
  copyFileSync(src, join(backupDir, file));

  const outWebp = join(bordersDir, `${parse(file).name}.webp`);
  await sharp(src).resize(512, 512, { fit: 'inside' }).webp({ quality: 85 }).toFile(outWebp);
  const afterKB = Math.round(statSync(outWebp).size / 1024);
  console.log(`[borders] ${file}: ${beforeKB} KB -> ${parse(file).name}.webp (${afterKB} KB)`);
}