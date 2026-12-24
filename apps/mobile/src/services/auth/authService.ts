import { LEGAL_VERSION, type Locale } from '@abouelela/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';

import type { RecoveryLink } from '@/domain/account/recovery';

import { AuthFailure, toAuthFailure } from '@/domain/account/authErrors';

import { normalizeEmail } from '@/domain/account/validation';

export { AuthFailure, toAuthFailure, type AuthErrorCode } from '@/domain/account/authErrors';
import { getSupabaseClient } from '@/lib/supabase';

export interface AuthService {
  /** False in builds without Supabase credentials — the app then runs in guest mode only. */
  readonly available: boolean;
  signIn(email: string, password: string): Promise<void>;
  /** Returns true when the project requires e-mail confirmation before the first sign-in. */
  signUp(input: { email: string; password: string; displayName: string; locale: Locale }): Promise<{ needsConfirmation: boolean }>;
  /** Confirms the sign-up with the code from the e-mail and signs the player in. */
  verifySignUpOtp(email: string, code: string): Promise<void>;
  /** Sends a new sign-up code. Throws `rate_limited` with the server wait time while cooling down. */
  resendSignUpOtp(email: string): Promise<void>;
  /** E-mails a reset code (and a link that opens the app at /auth/reset). */
  sendPasswordReset(email: string): Promise<void>;
  /** Signs in with the 6-digit code from the reset e-mail so the password can be changed. */
  verifyRecoveryOtp(email: string, code: string): Promise<void>;
  /** Signs in with the recovery link so the password can be changed. */
  beginRecovery(link: RecoveryLink): Promise<void>;
  updatePassword(password: string): Promise<void>;
  signOut(): Promise<void>;
}

/** Deep link the reset e-mail returns to. Add it to Supabase → Auth → URL configuration → Redirect URLs. */
export const passwordResetRedirect = () => Linking.createURL('/auth/reset');

class SupabaseAuthService implements AuthService {
  readonly available = true;
  constructor(private readonly client: SupabaseClient) {}

  async signIn(email: string, password: string) {
    const { error } = await this.client.auth.signInWithPassword({ email: normalizeEmail(email), password }).catch((e: unknown) => ({ error: e }));
    if (error) throw toAuthFailure(error);
  }

  async signUp({ email, password, displayName, locale }: { email: string; password: string; displayName: string; locale: Locale }) {
    // display_name + preferred_locale are read by the handle_new_user() trigger to create the profile.
    const { data, error } = await this.client.auth
      .signUp({ email: normalizeEmail(email), password, options: { data: { display_name: displayName.trim(), preferred_locale: locale, terms_version: LEGAL_VERSION } } })
      .catch((e: unknown) => ({ data: { session: null, user: null }, error: e }));
    if (error) throw toAuthFailure(error);
    // Supabase returns a user with no identities when the e-mail is already registered.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new AuthFailure('email_taken');
    return { needsConfirmation: !data.session };
  }

  async verifySignUpOtp(email: string, code: string) {
    const { data, error } = await this.client.auth
      .verifyOtp({ email: normalizeEmail(email), token: code, type: 'signup' })
      .catch((e: unknown) => ({ data: { session: null }, error: e }));
    if (error) {
      const failure = toAuthFailure(error);
      // Supabase answers a wrong or expired code with otp_expired ("Token has expired or is invalid").
      throw failure.code === 'reset_link_expired' || failure.code === 'unknown' ? new AuthFailure('otp_invalid', failure.message) : failure;
    }
    if (!data.session) throw new AuthFailure('otp_invalid');
  }

  async resendSignUpOtp(email: string) {
    const { error } = await this.client.auth
      .resend({ type: 'signup', email: normalizeEmail(email) })
      .catch((e: unknown) => ({ error: e }));
    if (error) {
      const message = String((error as { message?: string } | null)?.message ?? '');
      const failure = toAuthFailure(error);
      // Keep Supabase's text ("… after 37 seconds") so the screen can show the real wait.
      if (failure.code === 'rate_limited' || /after \d+ seconds/i.test(message)) throw new AuthFailure('rate_limited', message);
      throw failure;
    }
  }

  async sendPasswordReset(email: string) {
    const { error } = await this.client.auth
      .resetPasswordForEmail(normalizeEmail(email), { redirectTo: passwordResetRedirect() })
      .catch((e: unknown) => ({ error: e }));
    if (error) throw toAuthFailure(error);
  }

  async verifyRecoveryOtp(email: string, code: string) {
    const { error } = await this.client.auth
      .verifyOtp({ email: normalizeEmail(email), token: code, type: 'recovery' })
      .catch((e: unknown) => ({ error: e }));
    if (error) {
      const failure = toAuthFailure(error);
      throw failure.code === 'reset_link_expired' || failure.code === 'unknown' ? new AuthFailure('otp_invalid', failure.message) : failure;
    }
  }

  async beginRecovery(link: RecoveryLink) {
    if (link.kind === 'error') throw new AuthFailure(link.reason === 'expired' ? 'reset_link_expired' : 'reset_link_invalid');
    if (link.kind === 'none') throw new AuthFailure('reset_link_invalid');
    const { error } =
      link.kind === 'tokens'
        ? await this.client.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken }).catch((e: unknown) => ({ error: e }))
        : await this.client.auth.exchangeCodeForSession(link.code).catch((e: unknown) => ({ error: e }));
    if (error) {
      const failure = toAuthFailure(error);
      throw failure.code === 'unknown' ? new AuthFailure('reset_link_invalid') : failure;
    }
  }

  async updatePassword(password: string) {
    const { error } = await this.client.auth.updateUser({ password }).catch((e: unknown) => ({ error: e }));
    if (error) throw toAuthFailure(error);
  }

  async signOut() {
    await this.client.auth.signOut().catch(() => undefined);
  }
}

class UnavailableAuthService implements AuthService {
  readonly available = false;
  private fail(): never {
    throw new AuthFailure('unavailable');
  }
  async signIn() {
    this.fail();
  }
  async signUp(): Promise<{ needsConfirmation: boolean }> {
    this.fail();
  }
  async verifySignUpOtp() {
    this.fail();
  }
  async resendSignUpOtp() {
    this.fail();
  }
  async sendPasswordReset() {
    this.fail();
  }
  async verifyRecoveryOtp() {
    this.fail();
  }
  async beginRecovery() {
    this.fail();
  }
  async updatePassword() {
    this.fail();
  }
  async signOut() {}
}

let service: AuthService | null = null;

export function getAuthService(): AuthService {
  if (!service) {
    const client = getSupabaseClient();
    service = client ? new SupabaseAuthService(client) : new UnavailableAuthService();
  }
  return service;
}
