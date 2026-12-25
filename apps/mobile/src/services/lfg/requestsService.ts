import { mapRequestError, parseLfgRequests, type LfgRequestError, type LfgRequestItem } from '@/domain/lfg/requests';
import { getSupabaseClient } from '@/lib/supabase';

export class LfgRequestFailure extends Error {
  constructor(readonly code: LfgRequestError) {
    super(code);
    this.name = 'LfgRequestFailure';
  }
}

async function call(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new LfgRequestFailure('offline');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new LfgRequestFailure(mapRequestError(error.message));
  return data;
}

export const fetchMyLfgRequests = async (): Promise<LfgRequestItem[]> => parseLfgRequests(await call('my_lfg_requests'));

/** `teamId` is the captain's own team when he invites a player; null when applying to a team. */
export const sendLfgRequest = (postId: string, teamId: string | null, message: string) =>
  call('send_lfg_request', { p_post: postId, p_team: teamId, p_message: message.trim() || null });

export const answerLfgRequest = (requestId: string, accept: boolean) => call('answer_lfg_request', { p_request: requestId, p_accept: accept });
export const withdrawLfgRequest = (requestId: string) => call('withdraw_lfg_request', { p_request: requestId });
export const renewLfgPost = (postId: string) => call('renew_lfg_post', { p_post: postId });
