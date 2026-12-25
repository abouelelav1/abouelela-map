import { getSupabaseClient } from '@/lib/supabase';

let serial = 0;

/** Live changes of one tournament, or of the whole list. Read policies apply to every event. */
export function subscribeToTournaments(tournamentId: string | null, onChange: () => void): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};
  const child = tournamentId ? { filter: `tournament_id=eq.${tournamentId}` } : {};
  const base = { event: '*' as const, schema: 'public' };
  let channel = supabase
    // A name of its own per subscription: two screens may follow the same tournament.
    .channel(`tournaments:${tournamentId ?? 'all'}:${++serial}`)
    .on('postgres_changes', { ...base, table: 'tournaments', ...(tournamentId ? { filter: `id=eq.${tournamentId}` } : {}) }, onChange)
    .on('postgres_changes', { ...base, table: 'tournament_registrations', ...child }, onChange);
  if (tournamentId) channel = channel.on('postgres_changes', { ...base, table: 'tournament_matches', ...child }, onChange);
  channel.subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
