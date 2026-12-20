import type { HeroRole, Locale } from '@abouelela/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

import { toAsciiDigits } from '@/domain/account/validation';

export interface GameAccount {
  mlbbUserId: string;
  serverId: string;
  inGameName: string | null;
  /** Only an admin can verify; the app always labels unverified IDs as self-reported. */
  isVerified: boolean;
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  countryCode: string;
  preferredLocale: Locale;
  favoriteRoles: HeroRole[];
  favoriteHeroIds: string[];
  createdAt: string;
  /** Storage path in the public `avatars` bucket, or null. */
  avatarPath: string | null;
  gameAccount: GameAccount | null;
}

export interface ProfileUpdate {
  displayName: string;
  countryCode: string;
  favoriteRoles: HeroRole[];
  favoriteHeroIds: string[];
  preferredLocale?: Locale;
  gameAccount: { mlbbUserId: string; serverId: string; inGameName: string } | null;
}

export interface ProfileRepository {
  getMine(userId: string): Promise<PlayerProfile | null>;
  updateMine(userId: string, update: ProfileUpdate): Promise<void>;
  setFavoriteHeroes(userId: string, heroIds: string[]): Promise<void>;
}

interface ProfileRow {
  id: string;
  display_name: string;
  country_code: string;
  preferred_locale: Locale;
  favorite_roles: HeroRole[] | null;
  favorite_hero_ids: string[] | null;
  created_at: string;
  avatar_url: string | null;
}
interface GameAccountRow {
  mlbb_user_id: string;
  server_id: string;
  in_game_name: string | null;
  is_verified: boolean;
}

export class SupabaseProfileRepository implements ProfileRepository {
  constructor(private readonly client: SupabaseClient) {}

  async getMine(userId: string): Promise<PlayerProfile | null> {
    const [profile, account] = await Promise.all([
      this.client.from('profiles').select('id, display_name, country_code, preferred_locale, favorite_roles, favorite_hero_ids, created_at, avatar_url').eq('id', userId).maybeSingle<ProfileRow>(),
      this.client.from('game_accounts').select('mlbb_user_id, server_id, in_game_name, is_verified').eq('user_id', userId).eq('is_primary', true).maybeSingle<GameAccountRow>(),
    ]);
    if (profile.error) throw new Error(profile.error.message);
    if (account.error) throw new Error(account.error.message);
    if (!profile.data) return null;
    const p = profile.data;
    return {
      id: p.id,
      displayName: p.display_name,
      countryCode: p.country_code,
      preferredLocale: p.preferred_locale,
      favoriteRoles: p.favorite_roles ?? [],
      favoriteHeroIds: p.favorite_hero_ids ?? [],
      createdAt: p.created_at,
      avatarPath: p.avatar_url ?? null,
      gameAccount: account.data
        ? { mlbbUserId: account.data.mlbb_user_id, serverId: account.data.server_id, inGameName: account.data.in_game_name, isVerified: account.data.is_verified }
        : null,
    };
  }

  async updateMine(userId: string, update: ProfileUpdate): Promise<void> {
    const { error } = await this.client
      .from('profiles')
      .update({
        display_name: update.displayName.trim(),
        country_code: update.countryCode,
        favorite_roles: update.favoriteRoles,
        favorite_hero_ids: update.favoriteHeroIds,
        ...(update.preferredLocale ? { preferred_locale: update.preferredLocale } : {}),
      })
      .eq('id', userId);
    if (error) throw new Error(error.message);
    const account = update.gameAccount;
    const { error: accountError } = await this.client.rpc('set_my_game_account', {
      p_mlbb_user_id: account ? toAsciiDigits(account.mlbbUserId) : null,
      p_server_id: account ? toAsciiDigits(account.serverId) : null,
      p_in_game_name: account?.inGameName.trim() || null,
    });
    if (accountError) throw new Error(accountError.message);
  }

  async setFavoriteHeroes(userId: string, heroIds: string[]): Promise<void> {
    const { error } = await this.client.from('profiles').update({ favorite_hero_ids: heroIds.slice(0, 20) }).eq('id', userId);
    if (error) throw new Error(error.message);
  }
}
