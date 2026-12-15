import type { Locale } from '@abouelela/shared';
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
  /** E-mails a reset link that opens the app at /auth/reset. */
  sendPasswordReset(email: string): Promise<void>;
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
      .signUp({ email: normalizeEmail(email), password, options: { data: { display_name: displayName.trim(), preferred_locale: locale } } })
      .catch((e: unknown) => ({ data: { session: null, user: null }, error: e }));
    if (error) throw toAuthFailure(error);
    // Supabase returns a user with no identities when the e-mail is already registered.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new AuthFailure('email_taken');
    return { needsConfirmation: !data.session };
  }

  async sendPasswordReset(email: string) {
    const { error } = await this.client.auth
      .resetPasswordForEmail(normalizeEmail(email), { redirectTo: passwordResetRedirect() })
      .catch((e: unknown) => ({ error: e }));
    if (error) throw toAuthFailure(error);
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
  async sendPasswordReset() {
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
