#!/usr/bin/env node
/**
 * Drop-in image pipeline for ABOUELELA MAP.
 *
 *   node scripts/asset-manifest.cjs           regenerate (writes only when something changed)
 *   node scripts/asset-manifest.cjs --check   exit 1 when the generated files are stale
 *   node scripts/asset-manifest.cjs --watch   regenerate whenever assets/images changes
 *
 * React Native can only bundle images through static `require()` calls, so a file that does not
 * exist yet cannot be referenced. This script scans `assets/images/<slot folders>/`, writes
 * `src/assets/localAssets.generated.ts` with one `require()` per file that is really there, and
 * rebuilds the root `ASSETS_NEEDED.md` checklist from the bundled game / cosmetics / partner data.
 * `metro.config.js` runs it on every Metro start and keeps a watcher open during development,
 * so copying an image into its folder makes it appear in the running app.
 *
 * Plain CommonJS on purpose: Metro loads it from metro.config.js on any Node version EAS uses.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const MOBILE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(MOBILE_DIR, '../..');
const IMAGES_DIR = path.join(MOBILE_DIR, 'assets', 'images');
const SEED_DIR = path.join(REPO_ROOT, 'packages', 'shared', 'seed');
const SLOTS_FILE = path.join(MOBILE_DIR, 'src', 'assets', 'asset-slots.json');
const MANIFEST_FILE = path.join(MOBILE_DIR, 'src', 'assets', 'localAssets.generated.ts');
const DOC_FILE = path.join(REPO_ROOT, 'ASSETS_NEEDED.md');

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp'];
const RATIO_TOLERANCE = 0.03;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

/** Folder part of a slot pattern, e.g. "heroes/{id}-banner" → "heroes". */
function slotFolder(pattern) {
  return pattern.split('/')[0];
}

/** Recursively list image files below the slot folders (root-level brand files are bundled statically). */
function scanImages(imagesDir = IMAGES_DIR) {
  const found = [];
  if (!fs.existsSync(imagesDir)) return found;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (dir === imagesDir) continue; // brand assets at the root are required directly
      const ext = path.extname(entry.name).slice(1).toLowerCase();
      if (!IMAGE_EXTS.includes(ext)) continue;
      const rel = toPosix(path.relative(imagesDir, full));
      found.push({ rel, key: rel.slice(0, -(ext.length + 1)).toLowerCase(), ext, full });
    }
  };
  walk(imagesDir);
  return found.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
}

/** Width/height from the PNG, JPEG or WebP header (no image library needed). */
function readImageSize(file) {
  let buf;
  try {
    const fd = fs.openSync(file, 'r');
    buf = Buffer.alloc(256 * 1024);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    buf = buf.subarray(0, n);
  } catch {
    return null;
  }
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      i += 2 + len;
    }
    return null;
  }
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  return null;
}

function ratioValue(ratio) {
  const [w, h] = ratio.split(':').map(Number);
  return w / h;
}

/** Names and ids of everything that needs an image, read from the bundled seeds. */
function loadSubjects(seedDir = SEED_DIR) {
  const game = readJson(path.join(seedDir, 'mlbb-seed.json'));
  const cosmetics = readJson(path.join(seedDir, 'cosmetics.json')).items;
  const partners = readJson(path.join(seedDir, 'sample-partners.json'));
  const named = (rows, nameOf = (r) => r.name) => rows.map((r) => ({ id: r.id, ar: nameOf(r).ar, en: nameOf(r).en }));
  const sources = {
    heroes: named(game.heroes),
    items: named(game.items),
    emblems: named(game.emblems),
    battleSpells: named(game.battleSpells),
    offers: partners.offers.map((o) => ({ id: o.id, ar: o.title.ar, en: o.title.en, sample: o.isSample !== false })),
    partners: partners.partners.map((p) => ({ id: p.id, ar: p.name.ar, en: p.name.en, sample: p.isSample === true })),
  };
  for (const item of cosmetics) {
    const key = `cosmetics:${item.type}`;
    (sources[key] ??= []).push({ id: item.slug, ar: item.nameAr, en: item.nameEn });
  }
  return sources;
}

function buildManifestSource(files) {
  const seen = new Map();
  const duplicates = [];
  for (const f of files) {
    if (seen.has(f.key)) duplicates.push(f.rel);
    else seen.set(f.key, f);
  }
  const lines = [...seen.values()].map(
    (f) => `  '${f.key}': require('../../assets/images/${f.rel}'),`,
  );
  const body = lines.length ? `{\n${lines.join('\n')}\n}` : '{}';
  const source = [
    '// AUTO-GENERATED by scripts/asset-manifest.cjs — do not edit by hand.',
    '// Regenerated on every Metro start and while it runs; or run `npm run assets`.',
    "import type { ImageSource } from 'expo-image';",
    '',
    '/** Images that really exist under assets/images/, keyed by slot path without extension. */',
    `export const LOCAL_ASSETS: Readonly<Record<string, ImageSource | number>> = ${body};`,
    '',
  ].join('\n');
  return { source, duplicates };
}

function md(text) {
  return String(text ?? '').replace(/\|/g, '\\|');
}

function buildDoc({ slotsSpec, subjects, files, brandInfo }) {
  const byKey = new Map(files.map((f) => [f.key, f]));
  const used = new Set();
  const out = [];
  const summary = [];
  const sections = [];
  let missingRequired = 0;

  for (const [slotName, slot] of Object.entries(slotsSpec.slots)) {
    const rows = subjects[slot.source] ?? [];
    const target = ratioValue(slot.ratio);
    let present = 0;
    const tableRows = rows.map((row) => {
      const key = slot.pattern.replace('{id}', row.id).toLowerCase();
      const file = byKey.get(key);
      let status = '⬜ ناقصة';
      let note = row.sample ? 'تجريبي (Sample)' : '';
      if (file) {
        used.add(file.key);
        present += 1;
        status = '✅ موجودة';
        const size = readImageSize(file.full);
        if (size && size.height > 0) {
          const actual = size.width / size.height;
          const sizeText = `${size.width}×${size.height}`;
          note = Math.abs(actual - target) / target > RATIO_TOLERANCE
            ? `⚠️ ${sizeText} — النسبة مش ${slot.ratio}، هتتقص`
            : sizeText;
        }
      } else if (!slot.optional && !row.sample) {
        missingRequired += 1;
      }
      const shown = file ? file.rel : `${slot.pattern.replace('{id}', row.id)}.${slot.ext}`;
      const name = row.ar.includes(row.en) ? md(row.ar) : `${md(row.ar)} · ${md(row.en)}`;
      return `| ${status} | \`${shown}\` | ${name} | ${note} |`;
    });

    summary.push(
      `| ${slot.titleAr} | \`${slotFolder(slot.pattern)}/\` | ${slot.ratio} | ${slot.size} | .${slot.ext}${slot.transparent ? ' (شفاف)' : ''} | ${present}/${rows.length}${slot.optional ? ' (اختياري)' : ''} |`,
    );
    sections.push(
      [
        `### ${slot.titleAr} — ${slot.titleEn}`,
        '',
        `- **المسار:** \`apps/mobile/assets/images/${slot.pattern}.${slot.ext}\``,
        `- **المقاس:** ${slot.size} — **النسبة:** ${slot.ratio}${slot.transparent ? ' — **خلفية شفافة (PNG)**' : ''}`,
        `- **بتظهر في:** ${slot.usedInAr}`,
        slot.notesAr ? `- **ملاحظات:** ${slot.notesAr}` : null,
        `- **لحد ما الصورة تتنسخ:** ${slotName === 'hero' || slotName === 'heroBanner' ? 'رسمة SVG داكنة بلون دور البطل' : 'Fallback داكن أنيق بنفس شكل المكان'}`,
        '',
        '| الحالة | المسار | الاسم | ملاحظات |',
        '| --- | --- | --- | --- |',
        ...(tableRows.length ? tableRows : ['| — | — | لا يوجد عناصر في الداتا حالياً | |']),
        '',
      ]
        .filter((l) => l !== null)
        .join('\n'),
    );
  }

  const unknown = files.filter((f) => !used.has(f.key));

  out.push(
    '# ASSETS_NEEDED — صور تطبيق ABOUELELA MAP',
    '',
    '> الملف ده **بيتولد تلقائياً** من `scripts/asset-manifest.cjs` (من داتا الأبطال والمعدات والكوزمتكس والمتاجر). متعدلوش بإيدك — أي تعديل هيتمسح. لتغيير المقاسات أو الأماكن عدّل `apps/mobile/src/assets/asset-slots.json`.',
    '',
    '## إزاي تضيف صورة',
    '',
    '1. انسخ الصورة في المسار المكتوب **بالظبط** جوه `apps/mobile/assets/images/` (الاسم بحروف صغيرة).',
    '2. أي امتداد من `.jpg` / `.jpeg` / `.png` / `.webp` شغال — الاسم بس اللي لازم يطابق. الامتداد المكتوب في الجدول هو المُفضّل.',
    '3. لو `npm start` شغال: الصورة بتظهر في التطبيق لوحدها خلال ثانية. لو مش شغال: أول ما تشغله، أو شغّل `npm run assets` من `apps/mobile`.',
    '4. أي صورة لسه متنسختش بيظهر مكانها Fallback داكن أنيق، فالتطبيق شغال وكامل في الحالتين.',
    '5. بعد النسخ ارجع للملف ده: هتلاقي الصورة اتعلّم عليها ✅، ولو النسبة غلط هيظهر ⚠️.',
    '6. لو مسحت أو غيّرت اسم صورة والتطبيق شغال، ممكن تظهر رسالة خطأ حمرا لثانية واحدة وتختفي لوحدها بعد ما الـ manifest يتحدّث.',
    '',
    '## حقوق الصور (مهم)',
    '',
    '- **ممنوع** صور Moonton الرسمية (Splash art، أيقونات المعدات والسبلز والإمبلمات من اللعبة) إلا بعد تصريح مكتوب. استخدم رسومات أصلية أو مرخّصة بس.',
    '- لوجوهات المتاجر الشريكة بإذن الشريك بس. الشركاء والعروض الحالية **تجريبية (Sample)** فصورهم اختيارية.',
    '- الألقاب (Titles) نص بس — مالهاش صور.',
    '',
    '## الملخص',
    '',
    `- **صور أساسية ناقصة:** ${missingRequired}`,
    '',
    '| القسم | الفولدر | النسبة | المقاس | الصيغة | الموجود |',
    '| --- | --- | --- | --- | --- | --- |',
    ...summary,
    '',
    '## الأصول الأساسية للهوية (موجودة — متغيرش أسماءها)',
    '',
    '| الحالة | المسار | النسبة | المقاس | بتظهر في |',
    '| --- | --- | --- | --- | --- |',
    ...slotsSpec.brand.map(
      (b) => {
        const info = brandInfo(b.file);
        const size = info.size ? `${info.size.width}×${info.size.height}` : b.size;
        return `| ${info.present ? '✅ موجودة' : '❌ مفقودة'} | \`${b.file}\` | ${b.ratio} | ${size} | ${b.usedInAr} |`;
      },
    ),
    '',
    '## التفاصيل',
    '',
    ...sections,
  );

  if (unknown.length) {
    out.push(
      '## ملفات موجودة بس مش مربوطة بحاجة',
      '',
      'غالباً اسم غلط (حرف زيادة أو ناقص) أو فولدر غلط — صحّح الاسم علشان تظهر في التطبيق:',
      '',
      ...unknown.map((f) => `- \`${f.rel}\``),
      '',
    );
  }

  return out.join('\n');
}

/** Make sure every slot folder exists (with a .gitkeep) so it is obvious where images go. */
function ensureFolders(slotsSpec, imagesDir = IMAGES_DIR) {
  for (const slot of Object.values(slotsSpec.slots)) {
    const dir = path.join(imagesDir, slotFolder(slot.pattern));
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const keep = path.join(dir, '.gitkeep');
    if (!fs.existsSync(keep)) fs.writeFileSync(keep, '');
  }
}

function writeIfChanged(file, content) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (current === content) return false;
  fs.writeFileSync(file, content);
  return true;
}

/** Compute both generated files. With `write`, update them on disk when they changed. */
function generate({ write = true, ensure = write } = {}) {
  const slotsSpec = readJson(SLOTS_FILE);
  if (ensure) ensureFolders(slotsSpec);
  const files = scanImages();
  const { source, duplicates } = buildManifestSource(files);
  const doc = buildDoc({
    slotsSpec,
    subjects: loadSubjects(),
    files,
    brandInfo: (file) => {
      const full = path.join(IMAGES_DIR, file);
      const present = fs.existsSync(full);
      return { present, size: present ? readImageSize(full) : null };
    },
  });
  const result = { manifest: source, doc, files, duplicates, changed: [] };
  if (write) {
    if (writeIfChanged(MANIFEST_FILE, source)) result.changed.push(MANIFEST_FILE);
    if (writeIfChanged(DOC_FILE, doc)) result.changed.push(DOC_FILE);
  }
  return result;
}

/** Regenerate on any change below assets/images. The watcher never keeps the process alive. */
function watch({ log = console.log } = {}) {
  let timer = null;
  const run = () => {
    try {
      const r = generate();
      if (r.changed.length) log(`[assets] ${r.files.length} image(s) bundled; manifest + ASSETS_NEEDED.md updated`);
      for (const d of r.duplicates) log(`[assets] duplicate ignored (same name, other extension): ${d}`);
    } catch (error) {
      log(`[assets] regenerate failed: ${error && error.message}`);
    }
  };
  const watcher = fs.watch(IMAGES_DIR, { recursive: true }, (_event, name) => {
    if (name && path.basename(String(name)) === '.gitkeep') return;
    clearTimeout(timer);
    // Short debounce: a copy of many files settles into one rebuild, and a deleted image is dropped
    // from the manifest before Metro's own rebuild reports it as missing for long.
    timer = setTimeout(run, 80);
    if (timer.unref) timer.unref();
  });
  watcher.unref();
  return watcher;
}

module.exports = {
  IMAGES_DIR,
  MANIFEST_FILE,
  DOC_FILE,
  scanImages,
  readImageSize,
  buildManifestSource,
  buildDoc,
  loadSubjects,
  generate,
  watch,
};

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  if (args.has('--check')) {
    const r = generate({ write: false });
    const stale = [
      [MANIFEST_FILE, r.manifest],
      [DOC_FILE, r.doc],
    ].filter(([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content);
    if (stale.length) {
      console.error(`[assets] stale: ${stale.map(([f]) => path.relative(REPO_ROOT, f)).join(', ')} — run \`npm run assets\``);
      process.exit(1);
    }
    console.log(`[assets] up to date (${r.files.length} image(s))`);
  } else {
    const r = generate();
    console.log(`[assets] ${r.files.length} image(s) bundled${r.changed.length ? '; updated ' + r.changed.map((f) => path.relative(REPO_ROOT, f)).join(', ') : '; nothing changed'}`);
    for (const d of r.duplicates) console.warn(`[assets] duplicate ignored (same name, other extension): ${d}`);
    if (args.has('--watch')) {
      console.log('[assets] watching assets/images … (Ctrl+C to stop)');
      watch().ref();
    }
  }
}
