'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { sendBroadcastNotification } from './dispatcher';
import { validateBroadcastInput } from './domain/notifications';

function go(params: Record<string, string>): never {
  redirect(`/notifications?${new URLSearchParams(params).toString()}`);
}

export async function sendBroadcastAction(fd: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const parsed = validateBroadcastInput({
    audience: String(fd.get('audience') ?? 'self'),
    titleAr: String(fd.get('title_ar') ?? ''),
    titleEn: String(fd.get('title_en') ?? ''),
    bodyAr: String(fd.get('body_ar') ?? ''),
    bodyEn: String(fd.get('body_en') ?? ''),
    route: String(fd.get('route') ?? ''),
  });
  if (!parsed.ok) go({ error: parsed.error });

  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');

  const res = await sendBroadcastNotification(db, user.id, parsed.data.audience, parsed.data.payload);
  if (!res.ok) go({ error: res.error });

  revalidatePath('/notifications');
  go({ notice: 'sent' });
}
