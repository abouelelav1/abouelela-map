/** Online part of global search (migration 025): players, teams and tournaments. */
export interface CommunityPlayer {
  playerNumber: number;
  displayName: string;
  countryCode: string;
  level: number;
}
export interface CommunityTeam {
  id: string;
  name: string;
  tag: string;
  logoUrl: string | null;
  members: number;
}
export interface CommunityTournament {
  id: string;
  title: { ar: string; en: string };
  status: string;
  startsAt: string | null;
  teamSize: number;
}
export interface CommunityResults {
  players: CommunityPlayer[];
  teams: CommunityTeam[];
  tournaments: CommunityTournament[];
}

export const EMPTY_COMMUNITY: CommunityResults = { players: [], teams: [], tournaments: [] };

const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Record<string, unknown>[]) : []);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);

export function parseCommunityResults(raw: unknown): CommunityResults {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    players: arr(o.players)
      .map((p) => ({ playerNumber: num(p.player_number), displayName: str(p.display_name), countryCode: str(p.country_code), level: num(p.level) }))
      .filter((p) => p.playerNumber > 0),
    teams: arr(o.teams)
      .map((t) => ({ id: str(t.id), name: str(t.name), tag: str(t.tag), logoUrl: str(t.logo_url) || null, members: num(t.members) }))
      .filter((t) => t.id),
    tournaments: arr(o.tournaments)
      .map((t) => {
        const title = (t.title && typeof t.title === 'object' ? t.title : {}) as Record<string, unknown>;
        const ar = str(title.ar);
        const en = str(title.en);
        return { id: str(t.id), title: { ar: ar || en, en: en || ar }, status: str(t.status), startsAt: str(t.starts_at) || null, teamSize: num(t.team_size) };
      })
      .filter((t) => t.id),
  };
}

export const communityTotal = (r: CommunityResults) => r.players.length + r.teams.length + r.tournaments.length;

/** Online search runs from 2 characters, or for any player number (with or without #). */
export function shouldSearchCommunity(query: string): boolean {
  const q = query.trim();
  return /^#?\d+$/.test(q) || q.length >= 2;
}
