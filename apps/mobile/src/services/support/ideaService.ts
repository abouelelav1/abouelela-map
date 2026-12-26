import { ideaPicturePath, IDEA_LIMITS, type IdeaPicture } from '@/domain/support/ideas';
import type { IdeaKind } from '@/domain/support/rules';
import { getSupabaseClient } from '@/lib/supabase';

import { createSupportTicket, SupportActionFailure } from './supportService';

const BUCKET = 'idea-pictures';

/** Sends an idea as a support ticket, its picture first. Returns the ticket's id. */
export async function sendIdea(userId: string, idea: { category: IdeaKind; subject: string; body: string }, picture: IdeaPicture | null): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new SupportActionFailure('offline');
  let path: string | null = null;
  if (picture) {
    const body = await fetch(picture.uri).then((r) => r.arrayBuffer()).catch(() => null);
    if (!body || body.byteLength > IDEA_LIMITS.maxPictureBytes) throw new SupportActionFailure('picture_failed');
    path = ideaPicturePath(userId, picture.mimeType);
    const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: picture.mimeType ?? 'image/jpeg', upsert: false });
    if (error) throw new SupportActionFailure('picture_failed');
  }
  try {
    return await createSupportTicket(userId, { ...idea, relatedPaymentOrderId: null, relatedTournamentId: null, attachmentPath: path });
  } catch (e) {
    // Without its ticket nobody would ever see the picture.
    if (path) await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
    throw e;
  }
}
