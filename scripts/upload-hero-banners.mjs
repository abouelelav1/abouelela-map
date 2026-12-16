#!/usr/bin/env node
/**
 * MOBA PRO — Self-host all 133 Hero HD Banners into Supabase Storage (`public-banners`).
 *
 * Zero external dependencies (uses Node 18+ built-in fetch).
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL = "https://<project-ref>.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY = "<your-service-role-key>"
 *   node scripts/upload-hero-banners.mjs
 *
 * Optional flags:
 *   --force       Re-upload files even if they already exist in `public-banners`
 *   --concurrency 6
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = join(ROOT, 'scripts', 'hero-banners-manifest.json');
const BUCKET = 'public-banners';

function loadDotEnvIfPresent(filePath) {
  if (!existsSync(filePath)) return;
  const raw = readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnvIfPresent(join(ROOT, '.env'));
loadDotEnvIfPresent(join(ROOT, '.env.local'));
loadDotEnvIfPresent(join(ROOT, 'apps', 'admin', '.env.local'));

const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  ''
).replace(/\/+$/, '');

const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  console.error('Set them in your terminal before running:');
  console.error('  $env:SUPABASE_URL = "https://<project-ref>.supabase.co"');
  console.error('  $env:SUPABASE_SERVICE_ROLE_KEY = "<your-service-role-key>"');
  console.error('  node scripts/upload-hero-banners.mjs');
  process.exit(1);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const concIdx = args.indexOf('--concurrency');
const concurrency = concIdx >= 0 ? Math.max(1, Math.min(12, Number(args[concIdx + 1]) || 6)) : 6;

const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));

async function ensureBucket() {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket/${BUCKET}`, {
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    },
  });
  if (res.ok) return;

  console.log(`Creating public bucket "${BUCKET}"...`);
  const createRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: true,
      file_size_limit: 5242880,
      allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'],
    }),
  });
  if (!createRes.ok && createRes.status !== 409) {
    const text = await createRes.text();
    throw new Error(`Failed to create bucket "${BUCKET}" (${createRes.status}): ${text}`);
  }
}

async function listExistingHeroFiles() {
  const existing = new Set();
  let offset = 0;
  const limit = 200;
  while (true) {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers: {
        apikey: SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefix: 'heroes', limit, offset }),
    });
    if (!res.ok) break;
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) break;
    for (const row of rows) {
      if (row?.name) existing.add(`heroes/${row.name}`);
    }
    if (rows.length < limit) break;
    offset += limit;
  }
  return existing;
}

async function fetchWithRetry(url, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'MOBA-PRO-Asset-Sync/1.0' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentType = res.headers.get('content-type') || 'image/jpeg';
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength < 1000) throw new Error(`Image too small (${bytes.byteLength} bytes)`);
      return { bytes, contentType };
    } catch (err) {
      lastErr = err;
      if (i < attempts) await new Promise((r) => setTimeout(r, 600 * i));
    }
  }
  throw lastErr;
}

async function uploadBanner(entry) {
  const { bytes, contentType } = await fetchWithRetry(entry.sourceUrl);
  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${entry.storagePath}`;
  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': contentType.split(';')[0].trim() || 'image/jpeg',
      'cache-control': '31536000',
      'x-upsert': 'true',
    },
    body: bytes,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upload failed (${res.status}): ${text}`);
  }
  return bytes.byteLength;
}

async function main() {
  console.log(`MOBA PRO — Syncing ${manifest.length} hero banners to ${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/heroes/`);
  await ensureBucket();
  const existing = force ? new Set() : await listExistingHeroFiles();

  let uploaded = 0;
  let skipped = 0;
  const failed = [];
  let cursor = 0;

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= manifest.length) return;
      const entry = manifest[idx];
      if (!force && existing.has(entry.storagePath)) {
        skipped++;
        continue;
      }
      try {
        const size = await uploadBanner(entry);
        uploaded++;
        console.log(`[${uploaded + skipped + failed.length}/${manifest.length}] ✅ ${entry.slug} (${Math.round(size / 1024)} KB)`);
      } catch (err) {
        failed.push({ slug: entry.slug, error: String(err?.message || err) });
        console.error(`[${uploaded + skipped + failed.length}/${manifest.length}] ❌ ${entry.slug}: ${err?.message || err}`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  console.log('\n--- Summary ---');
  console.log(`Uploaded: ${uploaded}`);
  console.log(`Skipped (already in bucket): ${skipped}`);
  console.log(`Failed: ${failed.length}`);
  if (failed.length > 0) {
    console.error('Failed heroes:', failed);
    process.exit(1);
  }
  console.log('✅ All 133 hero banners are self-hosted in Supabase Storage!');
}

main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
