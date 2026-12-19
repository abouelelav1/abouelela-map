/** Growth analytics (migration 020): pure shaping for the admin dashboard. */

export interface DailyActive {
  day: string;
  installs: number;
  users: number;
  events: number;
}
export interface RetentionRow {
  cohort: string;
  installs: number;
  d1: number;
  d7: number;
  d30: number;
}
export interface FunnelStep {
  step: number;
  name: string;
  installs: number;
}

/** Percentage with one decimal; '—' when there is no base. */
export function pct(part: number, whole: number): string {
  if (!whole) return '—';
  return `${Math.round((part / whole) * 1000) / 10}%`;
}

/** Today / last 7 days / last 30 days from daily rows (days are distinct installs per day, so 7/30 are averages). */
export function activeSummary(rows: readonly DailyActive[]) {
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const last = sorted.at(-1);
  const avg = (n: number) => {
    const slice = sorted.slice(-n);
    return slice.length ? Math.round(slice.reduce((s, r) => s + r.installs, 0) / slice.length) : 0;
  };
  return {
    today: last?.installs ?? 0,
    todayUsers: last?.users ?? 0,
    avg7: avg(7),
    avg30: avg(30),
    events30: sorted.slice(-30).reduce((s, r) => s + r.events, 0),
  };
}

/** Weighted D1 / D7 / D30 over cohorts old enough to have reached that day. */
export function retentionTotals(rows: readonly RetentionRow[], todayIso: string) {
  const today = Date.parse(`${todayIso}T00:00:00Z`);
  const age = (cohort: string) => Math.floor((today - Date.parse(`${cohort}T00:00:00Z`)) / 86_400_000);
  const rate = (key: 'd1' | 'd7' | 'd30', days: number) => {
    const eligible = rows.filter((r) => age(r.cohort) >= days);
    const base = eligible.reduce((s, r) => s + r.installs, 0);
    return pct(eligible.reduce((s, r) => s + r[key], 0), base);
  };
  return { d1: rate('d1', 1), d7: rate('d7', 7), d30: rate('d30', 30) };
}

/** Step-to-step conversion for a funnel. */
export function funnelRows(steps: readonly FunnelStep[]) {
  return steps.map((s, i) => ({
    ...s,
    fromStart: pct(s.installs, steps[0]?.installs ?? 0),
    fromPrevious: i === 0 ? '100%' : pct(s.installs, steps[i - 1]?.installs ?? 0),
  }));
}

/** Funnels shown on the dashboard (event names from the app). */
export const FUNNELS: { key: string; ar: string; en: string; steps: string[] }[] = [
  { key: 'tournament', ar: 'من الفتح للتسجيل في بطولة', en: 'Open → tournament registration', steps: ['app_open', 'screen_view', 'tournament_registered'] },
  { key: 'search', ar: 'استخدام البحث', en: 'Search usage', steps: ['app_open', 'search_used'] },
  { key: 'share', ar: 'مشاركة الكارت (دعوة صحاب)', en: 'Card share (invites)', steps: ['app_open', 'player_card_viewed', 'player_card_shared'] },
];
