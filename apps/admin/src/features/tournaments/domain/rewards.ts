export const REWARD_PLACES = [1, 2, 3] as const;
export const REWARD_MAX = { coins: 5000, xp: 10000 } as const;

export interface TournamentReward {
  place: number;
  coins: number;
  xp: number;
}

/** Empty boxes mean zero; places with nothing are left out. */
export function parseRewards(read: (name: string) => string): { ok: true; data: TournamentReward[] } | { ok: false; error: 'bad_reward' } {
  const data: TournamentReward[] = [];
  for (const place of REWARD_PLACES) {
    const coins = Number(read(`coins_${place}`).trim() || '0');
    const xp = Number(read(`xp_${place}`).trim() || '0');
    if (!Number.isInteger(coins) || coins < 0 || coins > REWARD_MAX.coins || !Number.isInteger(xp) || xp < 0 || xp > REWARD_MAX.xp) return { ok: false, error: 'bad_reward' };
    if (coins || xp) data.push({ place, coins, xp });
  }
  return { ok: true, data };
}

export interface Sponsor {
  name: string | null;
  logoUrl: string | null;
  url: string | null;
}

function httpsOrNull(raw: string): string | null | false {
  const v = raw.trim();
  if (!v) return null;
  try {
    return new URL(v).protocol === 'https:' && v.length <= 300 ? v : false;
  } catch {
    return false;
  }
}

/** An empty name removes the sponsor. */
export function parseSponsor(input: { name: string; logoUrl: string; url: string }): { ok: true; data: Sponsor } | { ok: false; error: 'bad_sponsor' } {
  const name = input.name.trim();
  if (!name) return { ok: true, data: { name: null, logoUrl: null, url: null } };
  const logoUrl = httpsOrNull(input.logoUrl);
  const url = httpsOrNull(input.url);
  if (name.length < 2 || name.length > 60 || logoUrl === false || url === false) return { ok: false, error: 'bad_sponsor' };
  return { ok: true, data: { name, logoUrl, url } };
}
