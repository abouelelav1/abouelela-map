/**
 * The one patch number the app shows. It comes from the official patch notes on the server; this is what a
 * phone shows before it has ever been online. Raise it when a release is built after a new patch.
 */
export const CURRENT_PATCH_VERSION = '2.2.38';

const parts = (v: string) => v.split('.').map(Number);
const isVersion = (v: string | null | undefined): v is string => /^\d+(\.\d+){1,3}$/.test(v ?? '');

/** Below zero when `a` is older than `b`. */
export function comparePatch(a: string, b: string): number {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** The newest number known: from the server now, from the last visit, or the built-in one. */
export function currentPatch(...known: readonly (string | null | undefined)[]): string {
  return known.filter(isVersion).reduce((best, v) => (comparePatch(v, best) > 0 ? v : best), CURRENT_PATCH_VERSION);
}

/** Data written for an earlier patch than the current one says so. */
export const isOlderData = (dataPatch: string, current: string): boolean => isVersion(dataPatch) && comparePatch(dataPatch, current) < 0;
