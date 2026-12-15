/**
 * Public Supabase settings for the admin dashboard.
 *
 * Only the project URL and the anon / publishable key are allowed: every admin read and write
 * runs as the signed-in admin through Row Level Security. A service-role or secret key in a
 * `NEXT_PUBLIC_*` variable would be shipped to browsers, so it is rejected outright.
 */
export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

export type ConfigProblem = 'missing' | 'invalid_url' | 'placeholder' | 'service_role_key';

export type ConfigResult = { ok: true; config: SupabasePublicConfig } | { ok: false; problem: ConfigProblem };

const PLACEHOLDER_MARKERS = ['your-project-ref', 'your-anon', 'your-publishable'];

/** Decode a JWT payload without verifying it (only used to spot a service-role key). */
function jwtRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
    const payload = JSON.parse(json) as { role?: unknown };
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

export function isServiceRoleKey(key: string): boolean {
  return key.startsWith('sb_secret_') || jwtRole(key) === 'service_role';
}

export function validateSupabaseConfig(raw: { url?: string | null; anonKey?: string | null }): ConfigResult {
  const url = raw.url?.trim() ?? '';
  const anonKey = raw.anonKey?.trim() ?? '';
  if (!url || !anonKey) return { ok: false, problem: 'missing' };
  if (PLACEHOLDER_MARKERS.some((m) => url.includes(m) || anonKey.includes(m))) return { ok: false, problem: 'placeholder' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, problem: 'invalid_url' };
  }
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return { ok: false, problem: 'invalid_url' };
  if (isServiceRoleKey(anonKey)) return { ok: false, problem: 'service_role_key' };
  return { ok: true, config: { url: parsed.origin, anonKey } };
}

/** Reads the variables with static property access so Next.js can inline them where needed. */
export function readSupabaseConfig(): ConfigResult {
  return validateSupabaseConfig({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}
