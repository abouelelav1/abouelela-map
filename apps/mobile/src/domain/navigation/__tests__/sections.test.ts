import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { APP_SECTIONS, HOME_TOOLS, SECTION_GROUPS, sectionOf } from '../sections';

const APP = fileURLToPath(new URL('../../../app/', import.meta.url));
const files = readdirSync(APP, { recursive: true, encoding: 'utf8' }).map((f) => f.replace(/\\/g, '/')).filter((f) => f.endsWith('.tsx') && !f.includes('_layout') && !f.startsWith('+'));
const routeOf = (f: string) => `/${f.replace(/\.tsx$/, '').replace(/\([^)]+\)\//g, '').replace(/(^|\/)index$/, '')}`.replace(/\/$/, '') || '/';
const routes = new Map(files.map((f) => [routeOf(f), f]));

/** Opened from inside their own section, not from a menu. */
const INNER = /^\/(auth\/|academy\/(learn|plays|roles|glossary|pro)|account\/(edit|notifications|privacy|profile-details)|builds\/create|community\/new|welcome|play$|compete$|explore$|$)/;

describe('app sections', () => {
  it('every screen is in the list of sections, so none is hidden', () => {
    const listed = new Set<string>(APP_SECTIONS.map((x) => x.href));
    for (const route of routes.keys()) if (!route.includes('[') && !INNER.test(route)) assert.ok(listed.has(route), `${route} cannot be reached: add it to APP_SECTIONS`);
  });

  it('every section opens a real screen and has its own key', () => {
    for (const x of APP_SECTIONS) assert.ok(routes.has(x.href), x.href);
    assert.equal(new Set(APP_SECTIONS.map((x) => x.key)).size, APP_SECTIONS.length);
    for (const g of SECTION_GROUPS) assert.ok(APP_SECTIONS.some((x) => x.group === g.key), g.key);
    for (const key of HOME_TOOLS) assert.ok(sectionOf(key), key);
  });

  it('every screen outside the bottom bar has a way back', () => {
    const bar = new Set(['/', '/heroes', '/compete', '/profile', '/play', '/welcome']);
    for (const [route, file] of routes) {
      if (bar.has(route)) continue;
      const code = readFileSync(APP + file, 'utf8');
      assert.match(code, /BackHeader|router\.back\(\)|goBack|<Screen back|<AcScreen/, `${file} has no back button`);
    }
  });
});
