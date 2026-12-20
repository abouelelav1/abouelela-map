import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import generator from '../../../scripts/asset-manifest.cjs';
import slotsSpec from '../asset-slots.json';
import { assetKey, resolveAssetIn } from '../index';

const imagesDir = path.resolve(import.meta.dirname, '../../../assets/images');
const tmp = mkdtempSync(path.join(tmpdir(), 'abouelela-assets-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

/** Minimal PNG: signature + IHDR header is all the size reader needs. */
function fakePng(file: string, width: number, height: number) {
  const buf = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, buf);
}

describe('asset slots', () => {
  it('builds lower-case slot keys from the shared spec', () => {
    assert.equal(assetKey('hero', 'saber'), 'heroes/saber');
    assert.equal(assetKey('heroBanner', 'Saber'), 'heroes/saber-banner');
    assert.equal(assetKey('border', 'mythic-gold'), 'borders/mythic-gold');
    assert.equal(assetKey('partnerLogo', 'sample-arena-hub'), 'partners/sample-arena-hub-logo');
  });

  it('every slot reads ids from a real data source and recommends a known extension', () => {
    const subjects = generator.loadSubjects();
    for (const [name, slot] of Object.entries(slotsSpec.slots)) {
      assert.ok(subjects[slot.source]?.length, `${name} → ${slot.source} has no rows`);
      assert.ok(['jpg', 'png'].includes(slot.ext), `${name} ext`);
      assert.match(slot.ratio, /^\d+:\d+$/);
      assert.match(slot.pattern, /^[a-z-]+\/\{id\}(-[a-z]+)?$/);
    }
  });

  it('prefers a bundled file, then an https URL, else nothing', () => {
    const manifest = { 'heroes/saber': 42 };
    assert.deepEqual(resolveAssetIn(manifest, 'hero', 'saber', 'https://cdn.example/s.jpg'), { source: 42, origin: 'local' });
    assert.deepEqual(resolveAssetIn(manifest, 'hero', 'layla', 'https://cdn.example/l.jpg'), {
      source: { uri: 'https://cdn.example/l.jpg' },
      origin: 'remote',
    });
    assert.equal(resolveAssetIn(manifest, 'hero', 'layla', 'file:///etc/passwd'), null);
    assert.equal(resolveAssetIn(manifest, 'hero', 'layla', null), null);
    assert.equal(resolveAssetIn(manifest, 'hero', null), null);
  });

  it('falls back to the game icon pack before a remote URL, only for game slots', () => {
    const drop = { 'heroes/saber': 1 };
    const game = { 'heroes/saber': 2, 'heroes/layla': 3, 'items/boots': 4, 'borders/mythic-gold': 5 };
    assert.deepEqual(resolveAssetIn(drop, 'hero', 'saber', null, game), { source: 1, origin: 'local' });
    assert.deepEqual(resolveAssetIn(drop, 'hero', 'layla', 'https://cdn.example/l.jpg', game), { source: 3, origin: 'game' });
    assert.deepEqual(resolveAssetIn(drop, 'item', 'boots', null, game), { source: 4, origin: 'game' });
    // Cosmetics are ours: a stray key in the pack never fills them.
    assert.equal(resolveAssetIn(drop, 'border', 'mythic-gold', null, game), null);
    // Banners are not in the pack: the hero portrait does not leak into the banner slot.
    assert.equal(resolveAssetIn(drop, 'heroBanner', 'layla', null, game), null);
  });
});

describe('game icon pack', () => {
  it('registry keys follow <kind>/<id> and point at bundled WebP files', () => {
    const source = readFileSync(path.resolve(import.meta.dirname, '../assetRegistry.ts'), 'utf8');
    const entries = [...source.matchAll(/^ {2}'([a-z]+)\/([a-z0-9-]+)': require\('\.\.\/\.\.\/assets\/game\/([a-z]+)\/([a-z0-9-]+)\.webp'\),$/gm)];
    assert.ok(entries.length > 0, 'registry has entries');
    for (const [, kind, , folder, file] of entries) {
      assert.equal(kind, folder);
      assert.ok(existsSync(path.resolve(import.meta.dirname, `../../../assets/game/${folder}/${file}.webp`)), `${folder}/${file}.webp exists`);
    }
    // Every hero and item the app ships has a bundled icon.
    const keys = new Set(entries.map((e) => `${e[1]}/${e[2]}`));
    // Heroes released after the pack (2.2.23) show their remote image until an icon is dropped in.
    const NEWER_THAN_PACK = new Set(['dori']);
    for (const h of generator.loadSubjects().heroes ?? []) if (!NEWER_THAN_PACK.has(h.id)) assert.ok(keys.has(`heroes/${h.id}`), `hero ${h.id}`);
    for (const i of generator.loadSubjects().items ?? []) assert.ok(keys.has(`items/${i.id}`), `item ${i.id}`);
  });

  it('marks pack-covered slots with 🎮 and does not count them as missing', () => {
    const doc = generator.buildDoc({
      slotsSpec,
      subjects: { heroes: [{ id: 'layla', ar: 'ليلى', en: 'Layla' }, { id: 'miya', ar: 'ميا', en: 'Miya' }] },
      files: [],
      gamePack: new Set(['heroes/layla']),
      brandInfo: () => ({ present: true, size: { width: 2048, height: 2048 } }),
    });
    assert.match(doc, /\| 🎮 من حزمة اللعبة \| `heroes\/layla\.jpg` \| ليلى · Layla \|/);
    assert.match(doc, /\| ⬜ ناقصة \| `heroes\/miya\.jpg` \|/);
    assert.match(doc, /صور أساسية ناقصة:\*\* 1\b/);
    // The banner slot shares the heroes/ folder but is never filled by the pack.
    assert.doesNotMatch(doc, /🎮 من حزمة اللعبة \| `heroes\/layla-banner/);
  });
});

describe('asset manifest generator', () => {
  it('reads real JPEG sizes of the brand artwork', () => {
    assert.deepEqual(generator.readImageSize(path.join(imagesDir, 'app-icon.jpg')), { width: 2048, height: 2048 });
    assert.deepEqual(generator.readImageSize(path.join(imagesDir, 'home-spotlight-banner.jpg')), { width: 2720, height: 1530 });
    assert.deepEqual(generator.readImageSize(path.join(imagesDir, 'cosmetics-store-banner.jpg')), { width: 2720, height: 1530 });
  });

  it('scans slot folders only, keys case-insensitively and skips non-images', () => {
    const dir = path.join(tmp, 'scan');
    fakePng(path.join(dir, 'heroes', 'Saber.PNG'), 8, 8);
    fakePng(path.join(dir, 'items', 'boots.png'), 8, 8);
    writeFileSync(path.join(dir, 'items', 'notes.txt'), 'x');
    fakePng(path.join(dir, 'root-brand.png'), 8, 8);
    const files = generator.scanImages(dir);
    assert.deepEqual(
      files.map((f) => [f.rel, f.key]),
      [
        ['heroes/Saber.PNG', 'heroes/saber'],
        ['items/boots.png', 'items/boots'],
      ],
    );
  });

  it('emits one static require per file and ignores a second extension of the same name', () => {
    const { source, duplicates } = generator.buildManifestSource([
      { rel: 'heroes/saber.jpg', key: 'heroes/saber', ext: 'jpg', full: '' },
      { rel: 'heroes/saber.png', key: 'heroes/saber', ext: 'png', full: '' },
      { rel: 'items/boots.png', key: 'items/boots', ext: 'png', full: '' },
    ]);
    assert.match(source, /'heroes\/saber': require\('\.\.\/\.\.\/assets\/images\/heroes\/saber\.jpg'\),/);
    assert.match(source, /'items\/boots': require\('\.\.\/\.\.\/assets\/images\/items\/boots\.png'\),/);
    assert.deepEqual(duplicates, ['heroes/saber.png']);
    assert.match(generator.buildManifestSource([]).source, /= \{\};/);
  });

  it('marks present, missing, wrong-ratio and unmatched files in ASSETS_NEEDED', () => {
    const dir = path.join(tmp, 'doc');
    fakePng(path.join(dir, 'heroes', 'saber.png'), 1024, 1024);
    fakePng(path.join(dir, 'heroes', 'layla.png'), 1600, 900);
    fakePng(path.join(dir, 'heroes', 'sabre.png'), 512, 512);
    const doc = generator.buildDoc({
      slotsSpec,
      subjects: {
        heroes: [
          { id: 'saber', ar: 'سيبر', en: 'Saber' },
          { id: 'layla', ar: 'ليلى', en: 'Layla' },
          { id: 'miya', ar: 'ميا', en: 'Miya' },
        ],
      },
      files: generator.scanImages(dir),
      brandInfo: () => ({ present: true, size: { width: 2048, height: 2048 } }),
    });
    assert.match(doc, /\| ✅ موجودة \| `heroes\/saber\.png` \| سيبر · Saber \| 1024×1024 \|/);
    assert.match(doc, /\| ✅ موجودة \| `heroes\/layla\.png` \| ليلى · Layla \| ⚠️ 1600×900 — النسبة مش 1:1، هتتقص \|/);
    assert.match(doc, /\| ⬜ ناقصة \| `heroes\/miya\.jpg` \| ميا · Miya \|/);
    assert.match(doc, /- `heroes\/sabre\.png`/);
    assert.match(doc, /صور أساسية ناقصة:\*\* 1\b/);
  });

  it('committed manifest and ASSETS_NEEDED.md match the files on disk (run `npm run assets`)', () => {
    const fresh = generator.generate({ write: false });
    assert.equal(readFileSync(generator.MANIFEST_FILE, 'utf8'), fresh.manifest);
    assert.equal(readFileSync(generator.DOC_FILE, 'utf8'), fresh.doc);
  });
});
