import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { groupReports, parseDecision, parseReportStatus, snapshotText, type ReportRow } from './reports';

const row = (id: string, target: string, patch: Partial<ReportRow> = {}): ReportRow => ({
  id, reported_user_id: 'u', target_type: 'player', target_id: target, reason: 'spam', details: null, snapshot: {}, status: 'open', resolution_note: null, created_at: '', ...patch,
});

describe('reports', () => {
  it('needs a known decision and a note', () => {
    assert.deepEqual(parseDecision('ban', 'because'), { ok: false, error: 'bad_decision' });
    assert.deepEqual(parseDecision('dismiss', '  a '), { ok: false, error: 'bad_note' });
    assert.deepEqual(parseDecision('remove', ' insult '), { ok: true, data: { status: 'actioned', remove: true, note: 'insult' } });
    assert.deepEqual(parseDecision('action', 'warned'), { ok: true, data: { status: 'actioned', remove: false, note: 'warned' } });
    assert.deepEqual(parseDecision('dismiss', 'fine'), { ok: true, data: { status: 'dismissed', remove: false, note: 'fine' } });
  });

  it('groups reports of one target, most reported first', () => {
    const groups = groupReports([row('1', 'a'), row('2', 'b'), row('3', 'b')]);
    assert.deepEqual(groups.map((g) => [g.first.target_id, g.reports.length]), [['b', 2], ['a', 1]]);
    assert.equal(groupReports([row('1', 'a', { status: 'actioned', resolution_note: 'x' }), row('2', 'a', { status: 'actioned', resolution_note: 'y' })]).length, 2);
  });

  it('reads the stored text and the filter', () => {
    assert.deepEqual(snapshotText({ name: 'Ali', bio: ' ', note: 'hi', avatar: 'x' }), ['Ali', 'hi']);
    assert.equal(parseReportStatus('dismissed'), 'dismissed');
    assert.equal(parseReportStatus('x'), 'open');
  });
});
