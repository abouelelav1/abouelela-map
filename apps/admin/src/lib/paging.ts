/** Page numbers shared by every list. */
export interface PageInfo {
  page: number;
  pages: number;
  total: number;
  /** First and last row shown, from 1; both 0 for an empty list. */
  from: number;
  to: number;
}

export const parsePage = (raw: string | string[] | undefined): number => {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 0 && n < 100_000 ? n : 1;
};

export function pageInfo(total: number, wanted: number, size: number): PageInfo {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, wanted), pages);
  return { page, pages, total, from: total === 0 ? 0 : (page - 1) * size + 1, to: Math.min(total, page * size) };
}

/** Rows of one page of a list that is already here. A page past the end shows the last one. */
export function paginate<T>(rows: readonly T[], wanted: number, size: number): PageInfo & { rows: T[] } {
  const info = pageInfo(rows.length, wanted, size);
  return { ...info, rows: rows.slice((info.page - 1) * size, info.page * size) };
}

/** 1 … 4 5 6 … 14: the ends, the current page and its neighbours. `null` is a gap. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const wanted = [1, page - 1, page, page + 1, pages, ...(page <= 3 ? [2, 3, 4] : []), ...(page >= pages - 2 ? [pages - 1, pages - 2, pages - 3] : [])];
  const list = [...new Set(wanted)].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return list.flatMap((n, i) => {
    const gap = i > 0 ? n - list[i - 1]! : 1;
    return gap === 2 ? [n - 1, n] : gap > 2 ? [null, n] : [n];
  });
}

/** The same address with another page; page 1 has no number. */
export function withPage(path: string, params: Readonly<Record<string, string | null | undefined>>, page: number): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) q.set(key, value);
  if (page > 1) q.set('page', String(page));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
