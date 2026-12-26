import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NEW_IDEA_PROMPT, countDay, ideaPicturePath, ideaTicket, mayPrompt, type IdeaForm } from '../ideas';

const form: IdeaForm = { kind: 'idea', text: 'ضيفوا وضع ليلي للخريطة', skinName: '', picture: null, agreed: false };
const code = (change: Partial<IdeaForm>) => {
  const r = ideaTicket({ ...form, ...change });
  return r.ok ? r.value.category : r.error;
};

describe('the idea window', () => {
  it('takes an idea with words alone', () => assert.equal(code({}), 'idea'));
  it('says what is missing', () => {
    assert.equal(code({ text: 'قصير' }), 'text');
    assert.equal(code({ kind: 'skin', agreed: true }), 'name');
    assert.equal(code({ kind: 'design', agreed: true }), 'picture_missing');
    assert.equal(code({ kind: 'design', picture: { uri: 'a' } }), 'agree');
    assert.equal(code({ picture: { uri: 'a', mimeType: 'image/gif' } }), 'picture');
    assert.equal(code({ picture: { uri: 'a', fileSize: 6e6 } }), 'picture');
  });
  it('puts the name of the skin where the team sees it, inside the limits of a ticket', () => {
    const r = ideaTicket({ ...form, kind: 'skin', skinName: '  Abo   Elela ', agreed: true, text: 'x'.repeat(1500) });
    assert.ok(r.ok && r.value.subject === 'سكن باسم Abo Elela' && r.value.body.startsWith('الاسم على السكن: Abo Elela') && r.value.body.length <= 2000);
  });
  it('keeps pictures in the folder of their owner', () => assert.match(ideaPicturePath('u1', 'image/png', 5), /^u1\/5-[a-z0-9]+\.png$/));
  it('asks by itself on the second day, then rests a month, and never after a no', () => {
    const now = Date.parse('2027-01-10T00:00:00Z');
    let s = countDay(NEW_IDEA_PROMPT, '2027-01-09');
    assert.equal(mayPrompt(countDay(s, '2027-01-09'), now), false);
    s = countDay(s, '2027-01-10');
    assert.equal(mayPrompt(s, now), true);
    assert.equal(mayPrompt({ ...s, closedAt: now }, now + 29 * 864e5), false);
    assert.equal(mayPrompt({ ...s, closedAt: now }, now + 30 * 864e5), true);
    assert.equal(mayPrompt({ ...s, never: true }, now), false);
  });
});
