/** The check beside a verified player's name (migration 064). Pure. */
export type AccountMarkKind = 'verified' | 'season';

export const MARK_LABELS: Record<AccountMarkKind, { ar: string; en: string }> = {
  verified: { ar: 'حساب موثّق', en: 'Verified account' },
  season: { ar: 'موثّق السيزون ده', en: 'Verified this season' },
};

const isMark = (v: unknown): v is AccountMarkKind => v === 'verified' || v === 'season';
export function parseMarks(rows: unknown): Map<number, AccountMarkKind> {
  const out = new Map<number, AccountMarkKind>();
  for (const r of (Array.isArray(rows) ? rows : []) as { player_number?: unknown; mark?: unknown }[]) if (isMark(r.mark)) out.set(Number(r.player_number), r.mark);
  return out;
}

/** Joins the single questions of one moment into one call, so a list of fifty names asks once. */
export function createBatcher<T>(load: (keys: number[]) => Promise<Map<number, T>>, waitMs = 20, most = 100): (key: number) => Promise<T | null> {
  let waiting: { key: number; done: (v: T | null) => void; fail: (e: unknown) => void }[] = [];
  const flush = () => {
    const all = waiting;
    waiting = [];
    const keys = [...new Set(all.map((w) => w.key))];
    for (let i = 0; i < keys.length; i += most) {
      const part = keys.slice(i, i + most);
      const mine = all.filter((w) => part.includes(w.key));
      load(part).then(
        (found) => mine.forEach((w) => w.done(found.get(w.key) ?? null)),
        (e: unknown) => mine.forEach((w) => w.fail(e)),
      );
    }
  };
  return (key) =>
    new Promise((done, fail) => {
      if (waiting.length === 0) setTimeout(flush, waitMs);
      waiting.push({ key, done, fail });
    });
}
