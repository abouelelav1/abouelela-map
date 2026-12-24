import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deleteAccount, type DeletionClient } from '../accountDeletion';

function fake(files: Record<string, string[]>, opts: { refuse?: boolean; beginError?: string } = {}) {
  const calls: string[] = [];
  const client: DeletionClient = {
    rpc: (name) => {
      calls.push(name);
      return Promise.resolve({ error: name === 'begin_account_deletion' && opts.beginError ? { message: opts.beginError } : null });
    },
    storage: {
      from: (bucket) => ({
        list: (_folder, { limit }) => Promise.resolve({ data: (files[bucket] ?? []).slice(0, limit).map((name) => ({ name })), error: null }),
        remove: (paths) => {
          if (opts.refuse) return Promise.resolve({ data: [], error: null });
          files[bucket] = (files[bucket] ?? []).filter((n) => !paths.includes(`me/${n}`));
          return Promise.resolve({ data: paths, error: null });
        },
      }),
    },
  };
  return { client, calls, files };
}

describe('deleteAccount', () => {
  it('removes every page of files before the account', async () => {
    const f = fake({ avatars: ['a.jpg'], 'match-evidence': Array.from({ length: 230 }, (_, i) => `${i}.jpg`) });
    await deleteAccount(f.client, 'me');
    assert.deepEqual(Object.values(f.files).flat(), []);
    assert.deepEqual(f.calls, ['begin_account_deletion', 'delete_my_account']);
  });

  it('keeps the account when a check or a file removal fails', async () => {
    const refused = fake({ avatars: ['a.jpg'] }, { refuse: true });
    await assert.rejects(deleteAccount(refused.client, 'me'));
    assert.deepEqual(refused.calls, ['begin_account_deletion']);
    const captain = fake({ avatars: ['a.jpg'] }, { beginError: 'transfer or disband your team first' });
    await assert.rejects(deleteAccount(captain.client, 'me'));
    assert.deepEqual(captain.files.avatars, ['a.jpg']);
  });
});
