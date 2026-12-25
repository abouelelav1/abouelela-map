/**
 * Shop error codes and the mapper from Supabase / Edge Function messages.
 * Pure and dependency-free so it can be unit-tested without a Supabase or React Native runtime.
 */
export type CosmeticsErrorCode = 'sign_in_required' | 'insufficient_coins' | 'owned' | 'not_owned' | 'price_changed' | 'locked' | 'suspended' | 'unavailable' | 'network';

export class CosmeticsError extends Error {
  constructor(readonly code: CosmeticsErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'CosmeticsError';
  }
}

/** Maps Postgres error text from the security-definer functions onto stable codes. */
export function toCosmeticsError(message: string): CosmeticsError {
  if (/insufficient coins/i.test(message)) return new CosmeticsError('insufficient_coins', message);
  if (/already owned/i.test(message)) return new CosmeticsError('owned', message);
  if (/not owned/i.test(message)) return new CosmeticsError('not_owned', message);
  if (/sign in required/i.test(message)) return new CosmeticsError('sign_in_required', message);
  if (/not unlocked/i.test(message)) return new CosmeticsError('locked', message);
  if (/suspended/i.test(message)) return new CosmeticsError('suspended', message);
  if (/price changed/i.test(message)) return new CosmeticsError('price_changed', message);
  if (/not available|cannot be bought/i.test(message)) return new CosmeticsError('unavailable', message);
  // The Edge Function is a fail-closed stub until Google Play verification ships: its 501 must
  // not surface as a generic network error, or players think their connection is broken.
  if (/not implemented|not_implemented|verification is disabled|\b501\b/i.test(message)) {
    return new CosmeticsError('unavailable', message);
  }
  return new CosmeticsError('network', message);
}
