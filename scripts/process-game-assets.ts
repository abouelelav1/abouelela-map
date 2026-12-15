/**
 * Game asset pipeline: raw-mlbb-assets/ (git-ignored, ~430 MB) → light WebP icons bundled with the
 * mobile app + a generated static-require registry that works offline with Metro / Expo.
 *
 *   npx tsx scripts/process-game-assets.ts            # incremental (only new / changed sources)
 *   npx tsx scripts/process-game-assets.ts --force    # re-encode everything
 *   npx tsx scripts/process-game-assets.ts --check    # exit 1 if outputs / registry are out of date
 *   npx tsx scripts/process-game-assets.ts --source <dir>
 *
 * Bundled (small, used everywhere): hero portraits, items, emblems, talents, battle spells, skills.
 * NOT bundled (heavy): hero splash art and skins — those stay out of the APK.
 *
 * Source: third-party scrape (mlbbhub.com) of Moonton artwork. ABOUELELA MAP is an independent,
 * unofficial companion; the owner decided to ship these icons (see CLAUDE.md "Game Data Policy").
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const CHECK = args.includes('--check');
const sourceArg = args.indexOf('--source');
const SOURCE = resolve(ROOT, sourceArg >= 0 ? args[sourceArg + 1]! : 'raw-mlbb-assets');
const OUT_DIR = join(ROOT, 'apps/mobile/assets/game');
const REGISTRY = join(ROOT, 'apps/mobile/src/assets/assetRegistry.ts');

export const KINDS = ['heroes', 'items', 'emblems', 'talents', 'spells', 'skills'] as const;
export type Kind = (typeof KINDS)[number];

/** Square output size (px) and WebP quality per kind — sized for 3x phone screens at their UI size. */
export const ENCODING: Record<Kind, { size: number; quality: number }> = {
  heroes: { size: 192, quality: 78 },
  items: { size: 128, quality: 80 },
  emblems: { size: 128, quality: 82 },
  talents: { size: 96, quality: 80 },
  spells: { size: 96, quality: 80 },
  skills: { size: 96, quality: 76 },
};
const ENCODER_VERSION = 1; // bump to force a re-encode after changing the settings above

/** Raw slug → our dataset id where they differ. */
export const ID_ALIASES: Partial<Record<Kind, Record<string, string>>> = {
  emblems: { common: 'common-emblem', tank: 'tank-emblem', fighter: 'fighter-emblem', assassin: 'assassin-emblem', mage: 'mage-emblem', marksman: 'marksman-emblem', support: 'support-emblem' },
  talents: { inspire: 'inspire-talent', 'weapon-master': 'weapons-master' },
};
/** Extra keys pointing at the same image (our older ids). */
const EXTRA_KEYS: Partial<Record<Kind, Record<string, string>>> = {
  items: { 'magic-boots': 'magic-shoes' },
};

export const SKILL_TYPES: Record<string, 'passive' | 's1' | 's2' | 's3' | 'ultimate'> = {
  Passive: 'passive',
  'Skill 1': 's1',
  'Skill 2': 's2',
  'Skill 3': 's3',
  Ultimate: 'ultimate',
};

export interface Job {
  kind: Kind;
  id: string;
  src: string;
  aliases: string[];
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

interface RawData {
  statistics: { slug: string; portraitLocal?: string }[];
  items: { slug: string; iconUrlLocal?: string }[];
  emblems: { slug: string; iconUrlLocal?: string; standardTalents: { slug: string; iconUrlLocal?: string }[]; coreTalents: { slug: string; iconUrlLocal?: string }[] }[];
  spells: { slug: string; iconUrlLocal?: string }[];
  heroDetails: Record<string, { detail: { tabData: { skills?: { skills?: { type: string; iconLocal?: string }[] } } } }>;
}

/** Pure: raw data → one job per output image (deduplicated, slug-validated). */
export function planJobs(data: RawData): { jobs: Job[]; skipped: string[] } {
  const jobs = new Map<string, Job>();
  const skipped: string[] = [];
  const add = (kind: Kind, rawId: string, src: string | undefined) => {
    const id = ID_ALIASES[kind]?.[rawId] ?? rawId;
    if (!src || !SLUG.test(id)) {
      skipped.push(`${kind}/${rawId}`);
      return;
    }
    const key = `${kind}/${id}`;
    if (jobs.has(key)) return;
    const extra = EXTRA_KEYS[kind]?.[rawId];
    jobs.set(key, { kind, id, src, aliases: extra ? [extra] : [] });
  };
  for (const h of data.statistics) add('heroes', h.slug, h.portraitLocal);
  for (const i of data.items) add('items', i.slug, i.iconUrlLocal);
  for (const e of data.emblems) {
    add('emblems', e.slug, e.iconUrlLocal);
    for (const t of [...e.standardTalents, ...e.coreTalents]) add('talents', t.slug, t.iconUrlLocal);
  }
  for (const s of data.spells) add('spells', s.slug, s.iconUrlLocal);
  for (const [hero, d] of Object.entries(data.heroDetails)) {
    for (const s of d.detail.tabData.skills?.skills ?? []) {
      const slot = SKILL_TYPES[s.type];
      if (!slot) skipped.push(`skills/${hero}:${s.type}`);
      else add('skills', `${hero}-${slot}`, s.iconLocal);
    }
  }
  return { jobs: [...jobs.values()].sort((a, b) => `${a.kind}/${a.id}`.localeCompare(`${b.kind}/${b.id}`)), skipped };
}

/** Pure: deterministic registry source (one static require per image so Metro bundles it). */
export function buildRegistry(jobs: readonly Job[]): string {
  const entries: string[] = [];
  for (const j of jobs) {
    for (const key of [j.id, ...j.aliases]) entries.push(`  '${j.kind}/${key}': require('../../assets/game/${j.kind}/${j.id}.webp'),`);
  }
  entries.sort();
  const counts = KINDS.map((k) => `${k}: ${jobs.filter((j) => j.kind === k).length}`).join(', ');
  return `/* eslint-disable */
// AUTO-GENERATED by scripts/process-game-assets.ts — do not edit by hand.
// Source: raw-mlbb-assets/ (mlbbhub.com scrape of Moonton game art), compressed to WebP.
// ABOUELELA MAP is an independent, unofficial companion app, not affiliated with Moonton.
// ${counts}
import type { ImageSource } from 'expo-image';

export const GAME_ASSET_KINDS = ${JSON.stringify(KINDS)} as const;
export type GameAssetKind = (typeof GAME_ASSET_KINDS)[number];

/** '<kind>/<id>' → bundled WebP. Skills use '<hero-id>-<slot>' (passive, s1, s2, s3, ultimate). */
export const GAME_ASSETS: Readonly<Record<string, ImageSource | number>> = {
${entries.join('\n')}
};
`;
}

function encodingTag(kind: Kind) {
  const e = ENCODING[kind];
  return `v${ENCODER_VERSION}-${e.size}-${e.quality}`;
}

async function main() {
  const dataPath = join(SOURCE, 'data.json');
  if (!existsSync(dataPath)) {
    console.error(`[game-assets] ${relative(ROOT, dataPath)} not found. Unpack the asset pack into raw-mlbb-assets/ first.`);
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(dataPath, 'utf8')) as RawData;
  const { jobs, skipped } = planJobs(data);

  // Encoding settings are stamped in a sidecar so changed settings re-encode everything.
  const stampPath = join(OUT_DIR, '.encoding.json');
  const stamp = Object.fromEntries(KINDS.map((k) => [k, encodingTag(k)]));
  const previous = existsSync(stampPath) ? (JSON.parse(readFileSync(stampPath, 'utf8')) as Record<string, string>) : {};

  let encoded = 0;
  let missing = 0;
  const stale: string[] = [];
  for (const job of jobs) {
    const src = join(SOURCE, job.src);
    const out = join(OUT_DIR, job.kind, `${job.id}.webp`);
    if (!existsSync(src)) {
      missing++;
      console.warn(`[game-assets] missing source ${job.src} for ${job.kind}/${job.id}`);
      continue;
    }
    const upToDate = !FORCE && previous[job.kind] === stamp[job.kind] && existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs;
    if (upToDate) continue;
    if (CHECK) {
      stale.push(`${job.kind}/${job.id}`);
      continue;
    }
    const { size, quality } = ENCODING[job.kind];
    mkdirSync(dirname(out), { recursive: true });
    await sharp(src).resize(size, size, { fit: 'cover', position: 'attention' }).webp({ quality, effort: 6, smartSubsample: true }).toFile(out);
    encoded++;
  }

  // Remove outputs that no longer have a job (renamed / dropped ids).
  const wanted = new Set(jobs.map((j) => join(OUT_DIR, j.kind, `${j.id}.webp`)));
  for (const kind of KINDS) {
    const dir = join(OUT_DIR, kind);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (!wanted.has(p)) {
        if (CHECK) stale.push(`${kind}/${f} (orphan)`);
        else rmSync(p);
      }
    }
  }

  const available = jobs.filter((j) => existsSync(join(SOURCE, j.src)));
  const registry = buildRegistry(available);
  const current = existsSync(REGISTRY) ? readFileSync(REGISTRY, 'utf8') : '';
  if (CHECK) {
    if (current !== registry) stale.push('assetRegistry.ts');
    if (stale.length) {
      console.error(`[game-assets] out of date: ${stale.slice(0, 10).join(', ')}${stale.length > 10 ? ` (+${stale.length - 10})` : ''}. Run: npx tsx scripts/process-game-assets.ts`);
      process.exit(1);
    }
    console.log(`[game-assets] up to date (${available.length} images)`);
    return;
  }
  if (current !== registry) writeFileSync(REGISTRY, registry);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(stampPath, `${JSON.stringify(stamp, null, 2)}\n`);

  const sizes = KINDS.map((k) => {
    const dir = join(OUT_DIR, k);
    const files = existsSync(dir) ? readdirSync(dir) : [];
    const bytes = files.reduce((a, f) => a + statSync(join(dir, f)).size, 0);
    return { kind: k, files: files.length, bytes };
  });
  const total = sizes.reduce((a, s) => a + s.bytes, 0);
  console.log(`[game-assets] encoded ${encoded}, unchanged ${available.length - encoded}, missing sources ${missing}, unmapped ${skipped.length}`);
  for (const s of sizes) console.log(`  ${s.kind.padEnd(8)} ${String(s.files).padStart(4)} files  ${(s.bytes / 1024).toFixed(0).padStart(6)} KB`);
  console.log(`  total            ${(total / 1048576).toFixed(2)} MB → ${relative(ROOT, OUT_DIR)}`);
  if (skipped.length) console.log(`  unmapped: ${skipped.join(', ')}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
