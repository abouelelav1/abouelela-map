#!/usr/bin/env node
/**
 * MOBA PRO — Upload hero skin images to Supabase Storage (`hero-skins`) and fill `public.hero_skins`.
 *
 * Images come from the owner's local pack first (raw-mlbb-assets/<cardUrlLocal | hdUrlLocal>);
 * anything missing locally is downloaded from the pack's original URL. Zero dependencies (Node 18+).
 *
 * Usage (PowerShell, from D:\APP):
 *   node scripts/upload-hero-skins.mjs            # cards + HD, skips files already uploaded
 *   node scripts/upload-hero-skins.mjs --cards    # cards only (faster)
 *   node scripts/upload-hero-skins.mjs --force    # re-upload everything
 *
 * Reads SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY from the environment or from .env, .env.local or
 * apps/admin/.env.local (same as upload-hero-banners.mjs). The service role key never leaves this PC.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACK = join(ROOT, 'raw-mlbb-assets');
const MANIFEST = JSON.parse(readFileSync(join(ROOT, 'scripts', 'hero-skins-manifest.json'), 'utf8'));
const BUCKET = 'hero-skins';
const MAX_BYTES = 3 * 1024 * 1024;

function loadDotEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!process.env[key]) process.env[key] = val;
  }
}
loadDotEnv(join(ROOT, '.env'));
loadDotEnv(join(ROOT, '.env.local'));
loadDotEnv(join(ROOT, 'apps', 'admin', '.env.local'));

const URL_ = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
if (!URL_ || !KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (set them or put them in apps/admin/.env.local).');
  process.exit(1);
}
const args = process.argv.slice(2);
const force = args.includes('--force');
const cardsOnly = args.includes('--cards');
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };

async function existing(prefixes) {
  const set = new Set();
  for (const prefix of prefixes) {
    for (let offset = 0; ; offset += 1000) {
      const res = await fetch(`${URL_}/storage/v1/object/list/${BUCKET}`, {
        method: 'POST',
        headers: { ...H, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix, limit: 1000, offset }),
      });
      if (!res.ok) break;
      const rows = await res.json();
      for (const r of rows) if (r?.name) set.add(`${prefix}/${r.name}`);
      if (rows.length < 1000) break;
    }
  }
  return set;
}

async function readImage(localRel, remoteUrl) {
  if (localRel) {
    const p = join(PACK, localRel);
    if (existsSync(p)) return { bytes: readFileSync(p), from: 'local' };
  }
  if (!remoteUrl) throw new Error('no local file and no URL');
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(remoteUrl, { headers: { 'User-Agent': 'MOBA-PRO-Asset-Sync/1.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { bytes: Buffer.from(await res.arrayBuffer()), from: 'download' };
    } catch (e) {
      if (i === 3) throw e;
      await new Promise((r) => setTimeout(r, 700 * i));
    }
  }
  throw new Error('unreachable');
}

async function upload(path, bytes) {
  const res = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: { ...H, 'Content-Type': 'image/webp', 'cache-control': '31536000', 'x-upsert': 'true' },
    body: bytes,
  });
  if (!res.ok) throw new Error(`upload ${res.status}: ${await res.text()}`);
}

async function upsertRows(rows) {
  for (let i = 0; i < rows.length; i += 200) {
    const res = await fetch(`${URL_}/rest/v1/hero_skins?on_conflict=id`, {
      method: 'POST',
      headers: { ...H, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows.slice(i, i + 200)),
    });
    if (!res.ok) throw new Error(`hero_skins upsert ${res.status}: ${await res.text()}`);
  }
}

async function main() {
  console.log(`MOBA PRO — ${MANIFEST.length} skins → ${BUCKET}${cardsOnly ? ' (cards only)' : ''}`);
  const heroes = [...new Set(MANIFEST.map((s) => s.hero))];
  const have = force ? new Set() : await existing(heroes);
  const rows = [];
  const failed = [];
  let done = 0;
  let local = 0;
  let downloaded = 0;
  let cursor = 0;

  async function worker() {
    for (;;) {
      const s = MANIFEST[cursor++];
      if (!s) return;
      const row = { id: s.id, hero_slug: s.hero, name: s.name, tier: s.tier, price: s.price ?? null, sort_order: s.sort, card_path: null, hd_path: null, source: 'reference' };
      for (const kind of cardsOnly ? ['card'] : ['card', 'hd']) {
        const path = `${s.hero}/${s.id}-${kind}.webp`;
        try {
          if (have.has(path)) {
            row[`${kind}_path`] = path;
            continue;
          }
          const img = await readImage(kind === 'card' ? s.cardLocal : s.hdLocal, kind === 'card' ? s.cardUrl : s.hdUrl);
          if (img.bytes.byteLength > MAX_BYTES) throw new Error(`too large (${Math.round(img.bytes.byteLength / 1024)} KB)`);
          await upload(path, img.bytes);
          row[`${kind}_path`] = path;
          if (img.from === 'local') local++;
          else downloaded++;
        } catch (e) {
          failed.push(`${s.hero} / ${s.name} (${kind}): ${e?.message || e}`);
        }
      }
      if (cardsOnly) delete row.hd_path;
      rows.push(row);
      done++;
      if (done % 50 === 0) console.log(`  ${done}/${MANIFEST.length} …`);
    }
  }
  await Promise.all(Array.from({ length: 6 }, () => worker()));
  await upsertRows(rows);
  console.log(`✅ ${rows.length} skins saved — ${local} images from the local pack, ${downloaded} downloaded.`);
  if (failed.length) {
    console.log(`⚠️  ${failed.length} images failed:`);
    for (const f of failed.slice(0, 40)) console.log('   - ' + f);
  }
}

main().catch((e) => {
  console.error('❌', e?.message || e);
  process.exit(1);
});
