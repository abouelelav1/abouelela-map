/** "25 ديسمبر" / "25 Dec", always with 0–9 digits. Empty for a missing date. */
export function formatDate(iso: string, isAr: boolean): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: isAr ? 'long' : 'short' });
}
