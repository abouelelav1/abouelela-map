import type { LocalizedText, TournamentDetail, TournamentReward, TournamentSponsor } from './rules';

export const PLACE_LABELS: Record<TournamentReward['place'], LocalizedText> = {
  1: { ar: 'المركز الأول', en: '1st place' },
  2: { ar: 'المركز التاني', en: '2nd place' },
  3: { ar: 'نص النهائي', en: 'Semi-finalists' },
};

export function parseRewards(rows: unknown): TournamentReward[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .flatMap((raw): TournamentReward[] => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const place = Number(r.place);
      const coins = Number(r.coins ?? 0);
      const xp = Number(r.xp ?? 0);
      return (place === 1 || place === 2 || place === 3) && coins >= 0 && xp >= 0 && coins + xp > 0 ? [{ place, coins, xp }] : [];
    })
    .sort((a, b) => a.place - b.place);
}

const https = (v: unknown) => (typeof v === 'string' && v.startsWith('https://') ? v : null);

export function parseSponsor(row: Record<string, unknown>): TournamentSponsor | null {
  const name = typeof row.sponsor_name === 'string' ? row.sponsor_name.trim() : '';
  return name ? { name, logoUrl: https(row.sponsor_logo_url), url: https(row.sponsor_url) } : null;
}

export function rewardText(r: TournamentReward, isAr: boolean): string {
  return [r.coins ? `${r.coins} ${isAr ? 'كوينز' : 'Coins'}` : '', r.xp ? `${r.xp} XP` : ''].filter(Boolean).join(' + ');
}

/** Name of the winner of a finished tournament. */
export function championLabel(detail: TournamentDetail): string | null {
  const { status, winnerRegistrationId } = detail.tournament;
  if (status !== 'completed' || !winnerRegistrationId) return null;
  return detail.participants.find((p) => p.registrationId === winnerRegistrationId)?.label ?? null;
}

/** Text shared from a finished tournament. */
export function resultShareMessage(detail: TournamentDetail, isAr: boolean): string | null {
  const champion = championLabel(detail);
  if (!champion) return null;
  const final = detail.matches.filter((m) => m.stage !== 'group' && m.status === 'completed').sort((a, b) => b.round - a.round)[0];
  const name = (id: string | null) => detail.participants.find((p) => p.registrationId === id)?.label ?? '—';
  const score = final && final.scoreA !== null && final.scoreB !== null ? `${name(final.participantA)} ${final.scoreA} - ${final.scoreB} ${name(final.participantB)}` : null;
  const title = isAr ? detail.tournament.title.ar : detail.tournament.title.en;
  return [
    isAr ? `🏆 ${champion} بطل ${title}` : `🏆 ${champion} won ${title}`,
    score ? `${isAr ? 'النهائي' : 'Final'}: ${score}` : null,
    'MOBA PRO',
  ].filter(Boolean).join('\n');
}
