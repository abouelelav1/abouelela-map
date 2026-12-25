import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FIRST_STEPS, SECTION_GUIDE } from '../guide';
import { APP_SECTIONS, sectionOf } from '../sections';

describe('the app guide', () => {
  it('explains every section in both languages, and nothing that is gone', () => {
    for (const { key } of APP_SECTIONS) assert.ok((SECTION_GUIDE[key]?.ar.length ?? 0) > 10 && (SECTION_GUIDE[key]?.en.length ?? 0) > 10, key);
    for (const key of Object.keys(SECTION_GUIDE)) assert.ok(sectionOf(key), key);
  });

  it('starts with steps that open real sections', () => {
    for (const s of FIRST_STEPS) assert.ok(sectionOf(s.key), s.key);
  });
});
