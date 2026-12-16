import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canTransitionTournamentStatus,
  validateBestOfScore,
  validateTournamentInput,
  type TournamentInput,
} from './tournaments';

const baseInput: TournamentInput = {
  slug: 'cairo-cup-s1',
  titleAr: 'كأس القاهرة الموسم الأول',
  titleEn: 'Cairo Cup Season 1',
  teamSize: 5,
  maxParticipants: 16,
  bestOf: 3,
  entryFeeEgp: 0,
  registrationOpensAt: '2026-12-20T12:00:00Z',
  registrationClosesAt: '2026-12-25T12:00:00Z',
  startsAt: '2026-12-25T18:00:00Z',
};

describe('tournaments domain rules', () => {
  it('accepts valid tournament input and normalizes slug', () => {
    const res = validateTournamentInput({ ...baseInput, slug: '  Cairo-Cup-S1  ' });
    assert.equal(res.ok, true);
    if (res.ok) assert.equal(res.data.slug, 'cairo-cup-s1');
  });

  it('rejects invalid date ordering or unsupported team sizes', () => {
    assert.deepEqual(
      validateTournamentInput({
        ...baseInput,
        registrationOpensAt: '2026-12-26T12:00:00Z',
      }),
      { ok: false, error: 'invalid_date_order' },
    );
    assert.deepEqual(validateTournamentInput({ ...baseInput, teamSize: 3 }), {
      ok: false,
      error: 'bad_team_size',
    });
  });

  it('enforces exact best-of score rules', () => {
    assert.equal(validateBestOfScore(1, 'a', 1, 0), true);
    assert.equal(validateBestOfScore(1, 'a', 2, 0), false);
    assert.equal(validateBestOfScore(3, 'b', 1, 2), true);
    assert.equal(validateBestOfScore(3, 'b', 2, 2), false);
    assert.equal(validateBestOfScore(5, 'a', 3, 2), true);
  });

  it('validates allowed status transitions', () => {
    assert.equal(canTransitionTournamentStatus('draft', 'registration'), true);
    assert.equal(canTransitionTournamentStatus('registration', 'in_progress'), true);
    assert.equal(canTransitionTournamentStatus('completed', 'registration'), false);
  });
});