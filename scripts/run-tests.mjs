#!/usr/bin/env node
/**
 * Runs every workspace's node:test files.
 *
 * Why a script instead of a quoted `node --test "src/<all>/*.test.ts"` glob in package.json:
 * npm forwards the quoted pattern to Node verbatim, and Node treats a pattern that matches nothing as
 * `Could not find '<pattern>'`. A shell would expand it, but only when unquoted, which then
 * hands Node hundreds of literal file arguments and breaks the quoting the package scripts
 * rely on. Resolving the files here keeps the invocation portable across npm/shell/glob
 * support and independent of the caller's working directory.
 *
 * Usage: node scripts/run-tests.mjs [shared|mobile|admin]
 * With no argument it runs every workspace in dependency order.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// `--import` gets a file:// URL: a bare URL pathname is `/D:/...` on Windows, which Node cannot load.
const workspaces = {
  shared: { dir: 'packages/shared', setupModule: null },
  mobile: { dir: 'apps/mobile', setupModule: new URL('../apps/mobile/scripts/test-setup.mjs', import.meta.url).href },
  admin: { dir: 'apps/admin', setupModule: null },
};

// Node's built-in SQLite (`node:sqlite`) needs Node >= 22.5. `apps/mobile/src/db/__tests__/
// engine.test.ts` imports it at module load, so on an older runner it fails before its
// first assertion and would fail the whole run. Detect that import by content and skip just
// that file, so the rest of the suite stays meaningful; CI on Node 22 runs it.
const nodeMajor = Number(process.versions.node.split('.')[0]);
const nodeSupportsSqlite = nodeMajor >= 22;

const importPattern = /(?:\bfrom|\bimport|\brequire\()\s*\(?['"]([^'"]+)['"]/g;

/** True when the file, or anything it imports relatively, pulls in `node:sqlite`. */
function importsNodeSqlite(file, seen = new Set()) {
  if (seen.has(file)) return false;
  seen.add(file);
  let source;
  try {
    source = readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  if (/from ['"]node:sqlite['"]|require\(['"]node:sqlite['"]\)/.test(source)) return true;
  const dir = dirname(file);
  for (const [, specifier] of source.matchAll(importPattern)) {
    if (!specifier.startsWith('.')) continue;
    const candidates = [join(dir, specifier), join(dir, `${specifier}.ts`), join(dir, `${specifier}.mjs`), join(dir, specifier, 'index.ts')];
    const resolved = candidates.find((c) => existsSync(c) && statSync(c).isFile());
    if (resolved && importsNodeSqlite(resolved, seen)) return true;
  }
  return false;
}

const needsNodeSqlite = (file) => !nodeSupportsSqlite && importsNodeSqlite(file);

/** Collects `*.test.ts(x)` files under a directory, sorted for stable output. */
function findTestFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const entry of readdirSync(d).sort()) {
      const p = join(d, entry);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.test\.tsx?$/.test(entry)) out.push(p);
    }
  };
  walk(dir);
  return out;
}

function runWorkspace(key) {
  const { dir, setupModule } = workspaces[key];
  const cwd = join(root, dir);
  const setup = setupModule ? ['--import', setupModule] : [];
  const files = findTestFiles(cwd);
  if (files.length === 0) {
    console.error(`${key}: no test files found under ${cwd}`);
    return 1;
  }
  const skipped = files.filter(needsNodeSqlite);
  const runnable = files.filter((f) => !skipped.includes(f));
  if (skipped.length > 0) {
    console.warn(`${key}: skipping ${skipped.length} file(s) needing node:sqlite (Node ${process.versions.node})`);
  }
  if (runnable.length === 0) {
    console.error(`${key}: no runnable test files`);
    return 1;
  }
  console.log(`\n=== ${key}: ${runnable.length} file(s) ===`);
  const result = spawnSync(process.execPath, ['--import', 'tsx', ...setup, '--test', ...runnable.map((f) => relative(cwd, f))], {
    cwd,
    stdio: 'inherit',
  });
  if (result.signal) {
    console.error(`${key}: terminated by ${result.signal}`);
    return 1;
  }
  return result.status ?? 1;
}

const requested = process.argv[2];
if (requested && !workspaces[requested]) {
  console.error(`Unknown workspace "${requested}". Use one of: ${Object.keys(workspaces).join(', ')}`);
  process.exit(2);
}
const order = requested ? [requested] : ['shared', 'mobile', 'admin'];

let failed = 0;
for (const key of order) failed += runWorkspace(key);

console.log(`\n${failed === 0 ? 'PASS' : 'FAIL'}: ${order.length} workspace(s) tested`);
process.exit(failed === 0 ? 0 : 1);
