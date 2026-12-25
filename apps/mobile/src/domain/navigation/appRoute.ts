/** Addresses the server or an older version may send that have another name in the app. */
const ALIASES: Readonly<Record<string, string>> = { '': '/', '/account': '/profile', '/home': '/', '/index': '/', '/shop': '/cosmetics' };

/** The app's own address for a link: no scheme, no group names, no trailing slash. */
export function appRoute(route: string): string {
  const [path = '', query] = route.replace(/^[a-z][a-z0-9+.-]*:\/{2,3}/i, '/').split('?');
  const clean = `/${path}`.replace(/\/\([^)]+\)/g, '').replace(/\/{2,}/g, '/').replace(/\/$/, '');
  const known = ALIASES[clean] ?? clean;
  return query ? `${known}?${query}` : known;
}
