import type { AdminRole } from './roles';

/**
 * Route access rules, shared by the proxy (every request) and the server-side guards.
 * Pure and framework-free so the whole matrix is unit-tested.
 */
export const ROUTES = {
  home: '/',
  login: '/login',
  noAccess: '/no-access',
  notConfigured: '/not-configured',
  signOut: '/auth/signout',
  /** Privacy policy, terms and web account deletion: open to everyone (Google Play links to them). */
  legal: ['/legal/privacy', '/legal/terms', '/legal/delete-account'],
} as const;

/** Pages of things shared from the app: open to everyone, read-only, and public data only. */
const SHARED_PAGE = /^\/s\/(?:hero|player|post)\/[A-Za-z0-9-]{1,64}$/;

export type RouteKind = 'login' | 'no-access' | 'not-configured' | 'signout' | 'public' | 'protected';

export function classifyPath(pathname: string): RouteKind {
  if (pathname === ROUTES.login) return 'login';
  if (pathname === ROUTES.noAccess) return 'no-access';
  if (pathname === ROUTES.notConfigured) return 'not-configured';
  if (pathname === ROUTES.signOut) return 'signout';
  if ((ROUTES.legal as readonly string[]).includes(pathname)) return 'public';
  if (SHARED_PAGE.test(pathname)) return 'public';
  return 'protected';
}

/**
 * Only same-origin relative paths survive as a post-login destination, so `?next=` can never
 * become an open redirect (`//evil.com`, `/\evil.com`, `https://…`, control characters).
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw) return ROUTES.home;
  let value: string;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return ROUTES.home;
  }
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return ROUTES.home;
  if (/[\u0000-\u001f\u007f]/.test(value) || value.includes('://')) return ROUTES.home;
  const kind = classifyPath(value.split(/[?#]/)[0] ?? '/');
  return kind === 'protected' ? value : ROUTES.home;
}

export interface AccessInput {
  pathname: string;
  /** Query string including `?`, kept when bouncing to login so the admin lands where they were going. */
  search?: string;
  configured: boolean;
  signedIn: boolean;
  role: AdminRole | null;
}

export type AccessDecision = { action: 'next' } | { action: 'redirect'; to: string };

const next = (): AccessDecision => ({ action: 'next' });
const redirect = (to: string): AccessDecision => ({ action: 'redirect', to });

export function decideAccess({ pathname, search = '', configured, signedIn, role }: AccessInput): AccessDecision {
  const kind = classifyPath(pathname);

  if (kind === 'public') return next();
  if (!configured) return kind === 'not-configured' ? next() : redirect(ROUTES.notConfigured);
  if (kind === 'not-configured') return redirect(ROUTES.home);
  if (kind === 'signout') return next();

  if (kind === 'login') {
    if (!signedIn) return next();
    return role ? redirect(ROUTES.home) : redirect(ROUTES.noAccess);
  }

  if (kind === 'no-access') {
    if (!signedIn) return redirect(ROUTES.login);
    return role ? redirect(ROUTES.home) : next();
  }

  if (!signedIn) {
    const target = `${pathname}${search}`;
    return redirect(target === ROUTES.home ? ROUTES.login : `${ROUTES.login}?next=${encodeURIComponent(target)}`);
  }
  return role ? next() : redirect(ROUTES.noAccess);
}
