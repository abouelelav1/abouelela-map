import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { APP_SECTIONS } from '../../navigation/sections';
import { MISSION_GUIDES, missionGuide } from '../guide';
import { CLIENT_MISSION_EVENTS } from '../rules';

describe('mission guide', () => {
  it('every kind of mission says how it is done', () => {
    for (const key of [...CLIENT_MISSION_EVENTS, 'tournament_match_played', 'verify_profile'] as const) {
      const g = MISSION_GUIDES[key];
      for (const text of [g.action.ar, g.action.en, g.steps.ar, g.steps.en]) assert.ok(text.length > 5, key);
    }
  });

  it('a kind this version does not know has no guide', () => assert.equal(missionGuide('new_event'), null));

  it('every button opens a real screen', () => {
    const known = new Set<string>([...APP_SECTIONS.map((s) => s.href), '/builds/create']);
    for (const [key, g] of Object.entries(MISSION_GUIDES)) if (g.href) assert.ok(known.has(g.href), `${key}: ${g.href}`);
  });
});
