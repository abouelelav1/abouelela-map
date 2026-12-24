import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { contactLine, LEGAL } from './content';

describe('legal pages', () => {
  it('say the same things in both languages', () => {
    for (const doc of Object.values(LEGAL)) {
      assert.deepEqual(doc.ar.sections.map((s) => s.body.length), doc.en.sections.map((s) => s.body.length));
    }
  });

  it('state the periods the database really uses', () => {
    for (const locale of ['ar', 'en'] as const) {
      const text = JSON.stringify(LEGAL.privacy[locale]);
      assert.match(text, /180/);
      assert.match(text, /7 (أيام|days)/);
    }
  });

  it('always give a way to make contact', () => {
    assert.match(contactLine('en', 'help@example.com'), /help@example\.com/);
    assert.match(contactLine('ar', ''), /الدعم/);
  });
});
