/**
 * Permanent account deletion (migration 040), shared by the app and the web page so both remove
 * the same things: checks, then uploaded files, then the account. Works on any signed-in client.
 */
export const PLAYER_FILE_BUCKETS = ['avatars', 'verification-screenshots', 'payment-receipts', 'match-evidence', 'community-media', 'idea-pictures'] as const;

type Failure = { message: string } | null;
export interface DeletionClient {
  rpc(name: string, args: { p_confirm: string }): PromiseLike<{ error: Failure }>;
  storage: {
    from(bucket: string): {
      list(folder: string, options: { limit: number }): PromiseLike<{ data: { name: string }[] | null; error: Failure }>;
      remove(paths: string[]): PromiseLike<{ data: unknown[] | null; error: Failure }>;
    };
  };
}

const PAGE = 100;

export async function deleteAccount(client: DeletionClient, userId: string): Promise<void> {
  const begin = await client.rpc('begin_account_deletion', { p_confirm: 'DELETE' });
  if (begin.error) throw begin.error;
  for (const bucket of PLAYER_FILE_BUCKETS) {
    const files = client.storage.from(bucket);
    for (;;) {
      const { data, error } = await files.list(userId, { limit: PAGE });
      if (error) throw error;
      if (!data?.length) break;
      const removed = await files.remove(data.map((f) => `${userId}/${f.name}`));
      if (removed.error) throw removed.error;
      // Storage answers "nothing removed" when a file is refused; stop instead of looping.
      if (!removed.data?.length) throw new Error('files could not be removed');
    }
  }
  const { error } = await client.rpc('delete_my_account', { p_confirm: 'DELETE' });
  if (error) throw error;
}

/** Version of the terms and privacy policy shown at sign-up; raise it when either changes. */
export const LEGAL_VERSION = '2026-12-25';
