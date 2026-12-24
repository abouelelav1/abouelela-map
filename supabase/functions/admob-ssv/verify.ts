/**
 * Checks AdMob server-side verification callbacks for rewarded ads.
 * https://developers.google.com/admob/android/ssv — Google signs the query string (everything before
 * `&signature=`) with ECDSA P-256 / SHA-256. Pure Web Crypto, so it runs in Deno and in Node tests.
 */
export interface VerifierKey {
  keyId: number;
  /** SubjectPublicKeyInfo, base64. */
  base64: string;
}

export interface AdCallback {
  adUnit: string;
  transactionId: string;
  userId: string;
  cosmeticId: string;
  timestamp: number;
}

export type Verdict = { ok: true; callback: AdCallback } | { ok: false; reason: 'malformed' | 'unknown_key' | 'bad_signature' | 'too_old' };

const MAX_AGE_MS = 24 * 60 * 60 * 1000;

const fromBase64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** ASN.1 DER signature → the fixed 64-byte form Web Crypto expects; null when it is not a P-256 signature. */
export function derToRaw(der: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  const out = new Uint8Array(64);
  let at = 2;
  for (const part of [0, 1]) {
    if (der[at] !== 0x02) return null;
    const length = der[at + 1] ?? 0;
    let value = der.subarray(at + 2, at + 2 + length);
    if (value.length !== length || length === 0) return null;
    while (value.length > 32 && value[0] === 0) value = value.subarray(1);
    if (value.length > 32) return null;
    out.set(value, (part + 1) * 32 - value.length);
    at += 2 + length;
  }
  return at === der.length ? out : null;
}

export async function verifyCallback(query: string, keys: readonly VerifierKey[], now: number): Promise<Verdict> {
  const cut = query.indexOf('&signature=');
  const params = new URLSearchParams(query);
  const signature = params.get('signature');
  const keyId = Number(params.get('key_id'));
  if (cut < 0 || !signature || !Number.isFinite(keyId)) return { ok: false, reason: 'malformed' };
  const key = keys.find((k) => Number(k.keyId) === keyId);
  if (!key) return { ok: false, reason: 'unknown_key' };

  let valid = false;
  try {
    const raw = derToRaw(fromBase64(signature));
    if (!raw) return { ok: false, reason: 'bad_signature' };
    const publicKey = await crypto.subtle.importKey('spki', fromBase64(key.base64), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const signed = query.slice(0, cut);
    // Google's own verifier checks the decoded text; both forms are the same unless a value has escapes.
    for (const text of new Set([signed, decodeURIComponent(signed)])) {
      valid ||= await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, raw, new TextEncoder().encode(text));
    }
  } catch {
    return { ok: false, reason: 'bad_signature' };
  }
  if (!valid) return { ok: false, reason: 'bad_signature' };

  // Only what comes before the signature is trusted.
  const trusted = new URLSearchParams(query.slice(0, cut));
  const timestamp = Number(trusted.get('timestamp'));
  if (!(now - timestamp < MAX_AGE_MS)) return { ok: false, reason: 'too_old' };
  return {
    ok: true,
    callback: {
      adUnit: trusted.get('ad_unit') ?? '',
      transactionId: trusted.get('transaction_id') ?? '',
      userId: trusted.get('user_id') ?? '',
      cosmeticId: trusted.get('custom_data') ?? '',
      timestamp,
    },
  };
}
