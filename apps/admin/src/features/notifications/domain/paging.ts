import type { Result } from '@/lib/db/errors';

/** Kept below the API's 1,000-row response cap, so a short page always means the last page. */
export const BROADCAST_PAGE_SIZE = 500;

/** Reads every page of a query (inclusive `from`/`to` range) until a short page; stops on the first error. */
export async function collectPages<T>(
  fetchPage: (from: number, to: number) => Promise<Result<T[]>>,
  pageSize = BROADCAST_PAGE_SIZE,
): Promise<Result<T[]>> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    if (!page.ok) return page;
    all.push(...page.data);
    if (page.data.length < pageSize) return { ok: true, data: all };
  }
}
